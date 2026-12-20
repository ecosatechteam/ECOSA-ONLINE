require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const path = require('path')
const helmet = require('helmet')
const { rateLimit } = require('express-rate-limit')

const authRoute = require('./routes/auth')
const membersRoute = require('./routes/members')
const paymentsRoute = require('./routes/payments')
const postsRoute = require('./routes/posts')
const resourcesRoute = require('./routes/resources')
const chaptersRoute = require('./routes/chapters')
const leadersRoute = require('./routes/leaders')
const projectsRoute = require('./routes/projects')
const heroSlidesRoute = require('./routes/heroSlides')
const authMiddleware = require('./middleware/auth')

const app = express()
const PORT = Number(process.env.PORT || 4000)
const isProduction = process.env.NODE_ENV === 'production'
const allowedOrigins = (process.env.ALLOWED_ORIGINS || (isProduction ? '' : 'http://localhost:5173,http://localhost:5174'))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

if (isProduction) app.set('trust proxy', 1)

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.includes(origin))
  },
}))
app.use(express.json({ limit: '15mb' }))
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

app.get('/api/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1
  const healthy = !isProduction || databaseConnected
  res.status(healthy ? 200 : 503).json({
    ok: healthy,
    database: databaseConnected ? 'connected' : 'disconnected',
  })
})

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Try again later.' },
})
const publicWriteRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Try again later.' },
})

app.use('/api/auth/login', authRateLimit)
app.use('/api/auth/forgot-password', authRateLimit)
app.use('/api/auth/reset-password', authRateLimit)
app.use('/api/members/register', publicWriteRateLimit)
app.use('/api/payments/checkout', publicWriteRateLimit)

app.use('/api', (req, res, next) => {
  if (isProduction && mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: 'The service is temporarily unavailable' })
  }
  next()
})

app.use('/api/auth', authRoute)
app.use('/api/members', membersRoute)
app.use('/api/payments', paymentsRoute)
app.use('/api/posts', postsRoute)
app.use('/api/resources', resourcesRoute)
app.use('/api/chapters', chaptersRoute)
app.use('/api/leaders', leadersRoute)
app.use('/api/projects', projectsRoute)
app.use('/api/hero-slides', heroSlidesRoute)

app.get('/api/admin/dashboard', authMiddleware, async (req, res) => {
  res.json({ ok: true, user: req.user })
})

async function start() {
  if (isProduction) {
    if (process.env.SKIP_MONGO === 'true') throw new Error('SKIP_MONGO cannot be enabled in production')
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in production')
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters in production')
    }
    if (!allowedOrigins.length) throw new Error('ALLOWED_ORIGINS must include the production frontend origin')
    if (!process.env.PUBLIC_APP_URL || !/^https:\/\//i.test(process.env.PUBLIC_APP_URL)) {
      throw new Error('PUBLIC_APP_URL must be an HTTPS URL in production')
    }
  }

  if (process.env.SKIP_MONGO === 'true') {
    if (isProduction) throw new Error('SKIP_MONGO cannot be enabled in production')
    console.warn('MongoDB startup skipped, continuing with in-memory mode')
  } else {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ecosa'
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
      })
      console.log('MongoDB connected')
    } catch (error) {
      if (isProduction) throw new Error(`MongoDB connection failed: ${error.message}`)
      console.warn('MongoDB not available, continuing with in-memory mode', error.message)
    }
  }

  await authRoute.initializeAdmin()
  return new Promise((resolve, reject) => {
    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
      resolve(server)
    })
    server.once('error', reject)
  })
}

if (require.main === module) {
  let server
  start()
    .then((httpServer) => { server = httpServer })
    .catch(async (error) => {
      console.error('Backend startup failed:', error.message)
      try {
        await mongoose.disconnect()
      } catch (disconnectError) {
        console.error('MongoDB shutdown after startup failure failed:', disconnectError.message)
      }
      process.exitCode = 1
    })

  const shutdown = () => {
    if (!server) return
    server.close(() => {
      mongoose.disconnect()
        .then(() => process.exit(0))
        .catch(() => process.exit(1))
    })
  }
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)
}

module.exports = { app, start }
