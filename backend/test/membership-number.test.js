const assert = require('node:assert/strict')
const test = require('node:test')

process.env.NODE_ENV = 'test'

const { generateMembershipNumber } = require('../server/utils/membershipNumbers')
const { upsertMember } = require('../server/utils/store')

test('membership numbers continue after the built-in roster and current EC numbers', async () => {
  assert.equal(await generateMembershipNumber(), 'EC-021')
  assert.equal(await generateMembershipNumber(), 'EC-022')

  upsertMember({
    id: 'legacy-numbered-member',
    email: 'legacy-numbered-member@example.com',
    membershipNumber: 'EC-734822',
  })
  upsertMember({
    id: 'current-numbered-member',
    email: 'current-numbered-member@example.com',
    membershipNumber: 'EC-027',
  })

  assert.equal(await generateMembershipNumber(), 'EC-734823')
})
