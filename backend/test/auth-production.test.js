const assert = require('node:assert/strict')
const test = require('node:test')
const bcrypt = require('bcryptjs')
const express = require('express')
const jwt = require('jsonwebtoken')

process.env.NODE_ENV = 'production'
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters'

const authRoute = require('../server/routes/auth')
const authMiddleware = require('../server/middleware/auth')
const { addAdmin } = require('../server/utils/store')

test('production admin authentication rejects guest access and accepts valid credentials', async (t) => {
  const password = 'correct-test-password'
  addAdmin({
    id: 'test-admin',
    name: 'Test Admin',
    email: 'ecosaadmin@gmail.com',
    passwordHash: await bcrypt.hash(password, 4),
    role: 'admin',
  })

  const app = express()
  app.use(express.json())
  app.use('/api/auth', authRoute)
  app.get('/protected', authMiddleware, (req, res) => res.json({ ok: true }))

  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ecosaadmin@gmail.com', password }),
  })
  assert.equal(registration.status, 404)

  const missingEmailLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  assert.equal(missingEmailLogin.status, 401)

  const invalidLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ecosaadmin@gmail.com', password: 'guest-dashboard-access' }),
  })
  assert.equal(invalidLogin.status, 401)

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ecosaadmin@gmail.com', password }),
  })
  assert.equal(login.status, 200)
  const { token } = await login.json()
  assert.ok(token)

  const guestAccess = await fetch(`${baseUrl}/protected`, {
    headers: { Authorization: 'Bearer guest-dashboard-access' },
  })
  assert.equal(guestAccess.status, 401)

  const validAccess = await fetch(`${baseUrl}/protected`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(validAccess.status, 200)

  const nonAdminToken = jwt.sign({ email: 'member@example.com', role: 'member' }, process.env.JWT_SECRET)
  const nonAdminAccess = await fetch(`${baseUrl}/protected`, {
    headers: { Authorization: `Bearer ${nonAdminToken}` },
  })
  assert.equal(nonAdminAccess.status, 403)
})
