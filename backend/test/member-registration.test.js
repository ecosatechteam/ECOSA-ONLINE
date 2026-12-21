const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'registration-test-secret-at-least-thirty-two-characters'

const membersRoute = require('../server/routes/members')

test('registrations receive consecutive membership numbers and stay private until paid', async (t) => {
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
      id: 'registration-test-1',
      name: 'Test Member',
      email: 'registration-test@example.com',
      chapter: 'Kampala',
      paymentStatus: 'paid',
      membershipNumber: 'EC-999',
      profilePhotoStatus: 'approved',
      isAdmin: true,
    }),
  })

  assert.equal(response.status, 201)
  const member = await response.json()
  assert.equal(member.paymentStatus, 'pending')
  assert.equal(member.membershipNumber, 'EC-021')
  assert.equal(member.isAdmin, undefined)
  assert.equal(member.profilePhotoStatus, undefined)
  assert.equal(member.id, 'registration-test-1')

  const secondResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: 'registration-test-2',
      name: 'Second Test Member',
      email: 'registration-test-2@example.com',
      chapter: 'Kampala',
    }),
  })
  assert.equal(secondResponse.status, 201)
  assert.equal((await secondResponse.json()).membershipNumber, 'EC-022')

  const token = jwt.sign({ email: 'ecosaadmin@gmail.com', role: 'admin' }, process.env.JWT_SECRET)
  const approvalResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: member.name,
      email: member.email,
      phone: member.phone,
      gender: 'Other',
      chapter: member.chapter,
      paymentStatus: 'paid',
    }),
  })
  assert.equal(approvalResponse.status, 200)

  const adminRegistrationResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: 'admin-registration-test',
      name: 'Admin Registered Member',
      email: 'admin-registration-test@example.com',
      chapter: 'Kampala',
    }),
  })
  assert.equal(adminRegistrationResponse.status, 201)
  assert.equal((await adminRegistrationResponse.json()).membershipNumber, 'EC-023')

  const allMembersResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members?all=true`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(allMembersResponse.status, 200)
  const allMembers = await allMembersResponse.json()
  assert.deepEqual(
    allMembers.map((item) => item.membershipNumber),
    Array.from({ length: 23 }, (_, index) => `EC-${String(index + 1).padStart(3, '0')}`),
  )

  const publicMembersResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`)
  const publicMembers = await publicMembersResponse.json()
  const approvedMember = publicMembers.find((item) => item.email === 'registration-test@example.com')
  assert.ok(approvedMember)
  assert.equal(approvedMember.id, 'registration-test-1')
  assert.deepEqual(
    publicMembers.map((item) => item.membershipNumber),
    Array.from({ length: 21 }, (_, index) => `EC-${String(index + 1).padStart(3, '0')}`),
  )
})
