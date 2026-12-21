const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters'

const paymentsRoute = require('../server/routes/payments')
const { upsertMember } = require('../server/utils/store')

test('recording a Membership Fee updates the member payment status', async (t) => {
  const member = upsertMember({
    id: 'test-member',
    name: 'Test Member',
    email: 'member@example.com',
    paymentStatus: 'pending',
  })

  const app = express()
  app.use(express.json())
  app.use('/api/payments', paymentsRoute)
  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))

  const token = jwt.sign({ email: 'ecosaadmin@gmail.com', role: 'admin' }, process.env.JWT_SECRET)
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/payments/manual`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      memberEmail: member.email,
      amount: 20000,
      purpose: 'Membership Fee',
      method: 'bank',
      reference: 'BANK-TEST',
      paidAt: new Date().toISOString(),
    }),
  })

  assert.equal(response.status, 201)
  assert.equal(member.paymentStatus, 'paid')
  assert.equal(member.membershipNumber, 'EC-021')
  assert.equal((await response.json()).payment.status, 'paid')
})
