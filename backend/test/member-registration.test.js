const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')

process.env.NODE_ENV = 'test'

const membersRoute = require('../server/routes/members')

test('public registration ignores client-supplied payment and admin fields', async (t) => {
  const app = express()
  app.use(express.json())
  app.use('/api/members', membersRoute)
  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/members/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Member',
      email: 'registration-test@example.com',
      chapter: 'Kampala',
      paymentStatus: 'paid',
      membershipNumber: 'ECOSA-ADMIN',
      profilePhotoStatus: 'approved',
      isAdmin: true,
    }),
  })

  assert.equal(response.status, 201)
  const member = await response.json()
  assert.equal(member.paymentStatus, 'pending')
  assert.equal(member.membershipNumber, undefined)
  assert.equal(member.isAdmin, undefined)
  assert.equal(member.profilePhotoStatus, undefined)
})
