const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')
const { listMembers } = require('../server/utils/store')

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'registration-test-secret-at-least-thirty-two-characters'

const membersRoute = require('../server/routes/members')

test('roster sync skips unmarked member records and matches stored roster numbers', () => {
  assert.equal(membersRoute.shouldSyncOfficialRosterMember({}), false)
  assert.equal(membersRoute.shouldSyncOfficialRosterMember({ officialRosterVersion: '2025-2026' }, '2026-2027'), true)
  assert.equal(membersRoute.shouldSyncOfficialRosterMember({ officialRosterVersion: '2026-2027' }, '2026-2027'), false)

  const identifiers = membersRoute.getStoredMemberIdentifiers([
    { _id: 'mongo-object-id', membershipNumber: 'EC-001' },
  ])
  assert.equal(identifiers.has('mongo-object-id'), true)
  assert.equal(identifiers.has('EC-001'), true)
})

test('registrations receive consecutive membership numbers and stay private until paid', async (t) => {
  const app = express()
  app.use(express.json())
  app.use('/api/members', membersRoute)
  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))

  const initialPublicResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`)
  assert.equal((await initialPublicResponse.json()).length, 20)
  assert.equal(listMembers().length, 20)

  const invalidBusinessLinkResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Invalid Link Member',
      email: 'invalid-link@example.com',
      chapter: 'Kampala',
      hasBusiness: true,
      businessWebsite: 'safe.example\njavascript:alert(1)',
    }),
  })
  assert.equal(invalidBusinessLinkResponse.status, 400)

  const invalidBusinessWhatsAppResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Invalid WhatsApp Member',
      email: 'invalid-whatsapp@example.com',
      chapter: 'Kampala',
      hasBusiness: true,
      businessWhatsApp: '0770000000',
    }),
  })
  assert.equal(invalidBusinessWhatsAppResponse.status, 400)

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/members/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: 'registration-test-1',
      name: 'Test Member',
      email: 'registration-test@example.com',
      chapter: 'Kampala',
      hasBusiness: true,
      businessName: 'Test Trading',
      businessWebsite: 'test-trading.example\nsecond-site.example',
      socialMediaLinks: [
        'instagram.com/test-trading',
        'https://facebook.com/test-trading',
        'https://whatsapp.com/channel/0029VaExampleChannel',
      ],
      businessWhatsApp: '+256700000021',
      yearsAtECI: '2008-2012',
      yearOfCompletion: '2009',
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
  assert.equal(member.yearOfCompletion, '2012')
  assert.equal(member.businessWebsite, 'https://test-trading.example/\nhttps://second-site.example/')
  assert.deepEqual(member.socialMediaLinks, [
    'https://instagram.com/test-trading',
    'https://facebook.com/test-trading',
    'https://whatsapp.com/channel/0029VaExampleChannel',
  ])
  assert.equal(member.businessWhatsApp, '+256700000021')
  assert.equal(member.isAdmin, undefined)
  assert.equal(member.profilePhotoStatus, undefined)
  assert.equal(member.id, 'registration-test-1')

  const pendingPublicResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`)
  const pendingPublicMembers = await pendingPublicResponse.json()
  assert.equal(pendingPublicMembers.some((item) => item.id === member.id), false)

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
  const rosterStatusResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: 'EC-001',
      membershipNumber: 'EC-001',
      name: 'Agaba Francis',
      paymentStatus: 'pending',
    }),
  })
  assert.equal(rosterStatusResponse.status, 200, await rosterStatusResponse.clone().text())
  assert.equal((await rosterStatusResponse.json()).membershipNumber, 'EC-001')

  const restoreRosterStatusResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: 'EC-001',
      membershipNumber: 'EC-001',
      name: 'Agaba Francis',
      paymentStatus: 'paid',
    }),
  })
  assert.equal(restoreRosterStatusResponse.status, 200)

  const approvalResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: member.name,
      email: 'registration-test@example.com',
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
      email: ' ADMIN-REGISTRATION-TEST@EXAMPLE.COM ',
      chapter: 'Kampala',
      yearsAtECI: '2010-2014',
      yearOfCompletion: '2000',
    }),
  })
  assert.equal(adminRegistrationResponse.status, 201)
  const adminRegisteredMember = await adminRegistrationResponse.json()
  assert.equal(adminRegisteredMember.membershipNumber, 'EC-023')
  assert.equal(adminRegisteredMember.email, 'admin-registration-test@example.com')
  assert.equal(adminRegisteredMember.yearOfCompletion, '2014')

  const completionYearUpdate = await fetch(`http://127.0.0.1:${server.address().port}/api/members/${encodeURIComponent(member.id)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      originalEmail: 'registration-test@example.com',
      member: {
        name: 'Test Member',
        email: 'registration-test@example.com',
        gender: 'Other',
        chapter: 'Kampala',
        yearsAtECI: '2009-2015',
      },
    }),
  })
  assert.equal(completionYearUpdate.status, 200)
  assert.equal((await completionYearUpdate.json()).yearOfCompletion, '2015')

  const allMembersResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members?all=true`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(allMembersResponse.status, 200)
  const allMembers = await allMembersResponse.json()
  assert.deepEqual(
    allMembers.map((item) => item.membershipNumber),
    Array.from({ length: 23 }, (_, index) => `EC-${String(index + 1).padStart(3, '0')}`),
  )
  assert.equal(allMembers.find((item) => item.membershipNumber === 'EC-021').email, 'registration-test@example.com')

  const publicMembersResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members`)
  const publicMembers = await publicMembersResponse.json()
  const approvedMember = publicMembers.find((item) => item.membershipNumber === 'EC-021')
  assert.ok(approvedMember)
  assert.equal(approvedMember.id, 'registration-test-1')
  assert.equal(approvedMember.email, undefined)
  assert.equal(approvedMember.isAdmin, undefined)
  assert.ok(publicMembers.every((item) => item.email === undefined && item.isAdmin === undefined))
  assert.deepEqual(
    publicMembers.map((item) => item.membershipNumber),
    Array.from({ length: 21 }, (_, index) => `EC-${String(index + 1).padStart(3, '0')}`),
  )

  const unauthenticatedNumberEdit = await fetch(`http://127.0.0.1:${server.address().port}/api/members/EC-020/membership-number`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ membershipNumber: 'EC-040' }),
  })
  assert.equal(unauthenticatedNumberEdit.status, 401)

  const invalidNumberEdit = await fetch(`http://127.0.0.1:${server.address().port}/api/members/EC-020/membership-number`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ membershipNumber: 'not-an-ec-number' }),
  })
  assert.equal(invalidNumberEdit.status, 400)

  const duplicateRosterNumberEdit = await fetch(`http://127.0.0.1:${server.address().port}/api/members/EC-021/membership-number`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ membershipNumber: 'EC-020' }),
  })
  assert.equal(duplicateRosterNumberEdit.status, 409)

  const rosterNumberResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members/EC-019/membership-number`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ membershipNumber: 'EC-024' }),
  })
  assert.equal(rosterNumberResponse.status, 200, await rosterNumberResponse.clone().text())
  const updatedRosterMember = await rosterNumberResponse.json()
  assert.equal(updatedRosterMember.membershipNumber, 'EC-024')

  const updatedMembersResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members?all=true`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const updatedMembers = await updatedMembersResponse.json()
  assert.equal(updatedMembers.filter((item) => item.id === 'EC-019').length, 1)
  assert.equal(updatedMembers.find((item) => item.id === 'EC-019').membershipNumber, 'EC-024')
  assert.equal(updatedMembers.some((item) => item.membershipNumber === 'EC-019'), false)

  const memberNumberResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members/EC-021/membership-number`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ membershipNumber: 'EC-050' }),
  })
  assert.equal(memberNumberResponse.status, 200)
  assert.equal((await memberNumberResponse.json()).membershipNumber, 'EC-050')

  const duplicateNumberResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members/EC-022/membership-number`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ membershipNumber: 'EC-050' }),
  })
  assert.equal(duplicateNumberResponse.status, 409)

  const nextRegistrationResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/members/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Next Member',
      email: 'next-registration@example.com',
      chapter: 'Kampala',
    }),
  })
  assert.equal(nextRegistrationResponse.status, 201)
  assert.equal((await nextRegistrationResponse.json()).membershipNumber, 'EC-051')
})
