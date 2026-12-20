const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters'

const membersRoute = require('../server/routes/members')
const { upsertMember, listMembers } = require('../server/utils/store')

async function createServer(t) {
  const app = express()
  app.use(express.json())
  app.use('/api/members', membersRoute)
  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/members`
  const token = jwt.sign({ email: 'ecosaadmin@gmail.com', role: 'admin' }, process.env.JWT_SECRET)
  return { baseUrl, token }
}

test('only an authenticated admin can delete a member', async (t) => {
  const member = upsertMember({
    id: 'member-delete-test',
    name: 'Member Delete Test',
    email: 'member-delete-test@example.com',
  })
  const { baseUrl, token } = await createServer(t)

  const unauthorized = await fetch(`${baseUrl}/${member.id}`, { method: 'DELETE' })
  assert.equal(unauthorized.status, 401)

  const response = await fetch(`${baseUrl}/${member.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(listMembers().some((item) => item.id === member.id), false)
})

test('deleting a built-in roster member keeps it hidden from the member list', async (t) => {
  const { baseUrl, token } = await createServer(t)
  const deleted = await fetch(`${baseUrl}/EC-001`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })

  assert.equal(deleted.status, 200)
  const response = await fetch(`${baseUrl}?all=true`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(response.status, 200)
  const members = await response.json()
  assert.equal(members.some((member) => member.membershipNumber === 'EC-001'), false)
})
