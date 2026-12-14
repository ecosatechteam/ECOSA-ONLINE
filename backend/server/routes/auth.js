const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const router = express.Router()
const Admin = require('../models/Admin')
const { addAdmin, findAdminByEmail, isDbConnected } = require('../utils/store')
const { sendEmail } = require('../utils/notifications')

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'ecosa-dev-secret')
const ADMIN_EMAIL = 'ecosaadmin@gmail.com'

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function isAllowedEmail(email) {
  return normalizeEmail(email) === ADMIN_EMAIL
}

async function findAdmin() {
  if (!isDbConnected()) return findAdminByEmail(ADMIN_EMAIL)
  const admin = await Admin.findOne({ email: ADMIN_EMAIL }).select('+resetTokenHash +resetTokenExpiresAt')
  return admin || findAdminByEmail(ADMIN_EMAIL)
}

async function ensureAdmin(password) {
  const existing = await findAdmin()
  if (existing) return existing

  const passwordHash = await bcrypt.hash(password, 10)
  const admin = new Admin({ name: 'ECOSA Administrator', email: ADMIN_EMAIL, passwordHash, role: 'admin' })
  if (!isDbConnected()) {
    return addAdmin({ id: ADMIN_EMAIL, name: 'ECOSA Administrator', email: ADMIN_EMAIL, passwordHash, role: 'admin' })
  }
  try {
    await admin.save()
    return admin
  } catch (err) {
    if (process.env.NODE_ENV === 'production') throw err
    return addAdmin({ id: ADMIN_EMAIL, name: 'ECOSA Administrator', email: ADMIN_EMAIL, passwordHash, role: 'admin' })
  }
}

async function initializeAdmin() {
  if (await findAdmin()) return

  const password = process.env.ADMIN_INITIAL_PASSWORD
  if (!password) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ADMIN_INITIAL_PASSWORD is required to initialize the first admin account')
    }
    return
  }
  if (String(password).length < (process.env.NODE_ENV === 'production' ? 12 : 8)) {
    throw new Error('ADMIN_INITIAL_PASSWORD must be at least 12 characters in production')
  }
  await ensureAdmin(password)
}

router.post('/register', async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ message: 'Admin registration is disabled' })
    }
    const { email, password } = req.body
    if (!isAllowedEmail(email)) return res.status(403).json({ message: 'Only the ECOSA admin email may be used' })
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' })
    if (String(password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' })
    const existing = await findAdmin()
    if (existing) return res.status(409).json({ message: 'Admin already exists. Use password reset.' })
    await ensureAdmin(password)
    res.status(201).json({ ok: true, message: 'Admin created' })
  } catch (err) {
    res.status(500).json({ message: 'Failed to register admin' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const { password } = req.body
    const email = normalizeEmail(req.body?.email)
    const admin = email === ADMIN_EMAIL ? await findAdmin() : null

    if (!email || !admin || !password || !(await bcrypt.compare(String(password), admin.passwordHash))) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const token = jwt.sign({ id: admin?._id || email, email, role: 'admin' }, JWT_SECRET, { expiresIn: '8h' })
    res.json({ ok: true, token, admin: { id: admin?._id || email, email, name: admin?.name || 'Admin' } })
  } catch (err) {
    res.status(500).json({ message: 'Login failed' })
  }
})

router.post('/forgot-password', async (req, res) => {
  let admin
  try {
    const email = normalizeEmail(req.body?.email)
    if (!isAllowedEmail(email)) {
      return res.json({ ok: true, message: 'If the admin email is valid, a reset link has been sent.' })
    }

    admin = await findAdmin()
    if (!admin) return res.status(503).json({ message: 'Admin account is not initialized' })
    const token = crypto.randomBytes(32).toString('hex')
    admin.resetTokenHash = crypto.createHash('sha256').update(token).digest('hex')
    admin.resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000)
    if (isDbConnected()) await admin.save()
    const appUrl = process.env.PUBLIC_APP_URL || process.env.FRONTEND_URL || 'http://localhost:5173'
    const resetUrl = `${appUrl.replace(/\/$/, '')}/admin/reset-password?token=${token}`

    try {
      await sendEmail(ADMIN_EMAIL, 'Reset your ECOSA admin password', `<p>Use this link to reset your ECOSA admin password. It expires in 15 minutes.</p><p><a href="${resetUrl}">${resetUrl}</a></p>`)
    } catch (error) {
      admin.resetTokenHash = ''
      admin.resetTokenExpiresAt = null
      if (isDbConnected()) await admin.save()
      console.error('Admin password reset email failed:', error.message)
      return res.status(503).json({ message: 'Password reset email is temporarily unavailable' })
    }

    res.json({ ok: true, message: 'If the admin email is valid, a reset link has been sent.' })
  } catch (error) {
    console.error('Admin password reset failed:', error.message)
    res.status(500).json({ message: 'Failed to request admin password reset' })
  }
})

router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body || {}
  const minimumPasswordLength = process.env.NODE_ENV === 'production' ? 12 : 8
  if (String(password || '').length < minimumPasswordLength) {
    return res.status(400).json({ message: `Password must be at least ${minimumPasswordLength} characters` })
  }

  try {
    const admin = await findAdmin()
    const tokenHash = crypto.createHash('sha256').update(String(token || '')).digest('hex')
    if (!admin
      || !admin.resetTokenHash
      || admin.resetTokenHash !== tokenHash
      || !admin.resetTokenExpiresAt
      || new Date(admin.resetTokenExpiresAt).getTime() < Date.now()) {
      return res.status(400).json({ message: 'Reset link is invalid or expired' })
    }

    admin.passwordHash = await bcrypt.hash(password, 10)
    admin.resetTokenHash = ''
    admin.resetTokenExpiresAt = null
    if (isDbConnected()) await admin.save()
    res.json({ ok: true, message: 'Password reset successfully' })
  } catch (err) {
    res.status(500).json({ message: 'Failed to reset admin password' })
  }
})

router.initializeAdmin = initializeAdmin

module.exports = router
