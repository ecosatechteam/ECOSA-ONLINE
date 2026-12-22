const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')

process.env.NODE_ENV = 'test'

const membersRoute = require('../server/routes/members')
const paymentsRoute = require('../server/routes/payments')
const { upsertMember } = require('../server/utils/store')

test('member reports require admin access and download all supported formats', async (t) => {
  const member = upsertMember({
    id: 'report-test-member',
    membershipNumber: 'EC-991',
    name: 'A&B <Member>',
    email: 'report-member@example.com',
    phone: '+256700000991',
    chapter: 'Kampala',
    yearsAtECI: '2008-2012',
    employment: 'Teacher',
    hasBusiness: true,
    businessName: 'Sample Business',
    businessDescription: 'Manual & online <support>',
    businessWebsite: 'https://example.com/',
    socialMediaLinks: ['https://instagram.com/example'],
    businessWhatsApp: '+256700000991',
    paymentStatus: 'pending',
    createdAt: new Date('2024-01-02T00:00:00.000Z'),
  })

  const app = express()
  app.use(express.json())
  app.use('/api/members', membersRoute)
  app.use('/api/payments', paymentsRoute)
  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))

  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const unauthorized = await fetch(`${baseUrl}/api/members/report?format=xls`)
  assert.equal(unauthorized.status, 401)

  const token = jwt.sign({ email: 'ecosaadmin@gmail.com', role: 'admin' }, process.env.JWT_SECRET || 'ecosa-dev-secret')
  const headers = { Authorization: `Bearer ${token}` }
  const spreadsheetResponse = await fetch(`${baseUrl}/api/members/report?format=xls`, { headers })
  assert.equal(spreadsheetResponse.status, 200)
  assert.match(spreadsheetResponse.headers.get('content-type'), /application\/vnd\.ms-excel/)
  assert.match(spreadsheetResponse.headers.get('content-disposition'), /\.xls"/)
  const spreadsheet = await spreadsheetResponse.text()
  assert.match(spreadsheet, /A&amp;B &lt;Member&gt;/)
  assert.match(spreadsheet, /Manual &amp; online &lt;support&gt;/)
  assert.match(spreadsheet, /https:\/\/example\.com\//)
  assert.match(spreadsheet, /https:\/\/instagram\.com\/example/)
  assert.match(spreadsheet, /\+256700000991/)
  assert.match(spreadsheet, /Agaba Francis/)
  assert.match(spreadsheet, /<Data ss:Type="String">2012<\/Data>/)

  const wordResponse = await fetch(`${baseUrl}/api/members/report?format=doc`, { headers })
  assert.equal(wordResponse.status, 200)
  assert.match(wordResponse.headers.get('content-disposition'), /\.doc"/)
  assert.match(await wordResponse.text(), /A&amp;B &lt;Member&gt;/)

  const pdfResponse = await fetch(`${baseUrl}/api/members/report?format=pdf`, { headers })
  assert.equal(pdfResponse.status, 200)
  assert.match(pdfResponse.headers.get('content-type'), /application\/pdf/)
  const pdf = Buffer.from(await pdfResponse.arrayBuffer())
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')

  const invalidFormat = await fetch(`${baseUrl}/api/members/report?format=csv`, { headers })
  assert.equal(invalidFormat.status, 400)

  const checkoutResponse = await fetch(`${baseUrl}/api/payments/checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  assert.equal(checkoutResponse.status, 503)
  assert.match((await checkoutResponse.json()).message, /not yet activated/i)

  assert.equal(member.membershipNumber, 'EC-991')
})
