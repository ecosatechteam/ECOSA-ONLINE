const Member = require('../models/Member')
const MembershipSequence = require('../models/MembershipSequence')
const MembershipNumberOverride = require('../models/MembershipNumberOverride')
const {
  isDbConnected,
  listMembers,
  listRosterMembershipNumberOverrides,
  nextLocalMembershipSequence,
} = require('./store')

const SEQUENCE_ID = 'membership-number'
const BUILT_IN_MEMBER_COUNT = 20

function getExistingSequence(membershipNumber) {
  const match = String(membershipNumber || '').match(/^EC-(\d+)$/i)
  if (!match) return 0
  const sequence = Number(match[1])
  return Number.isSafeInteger(sequence) ? sequence : 0
}

function formatMembershipNumber(sequence) {
  return `EC-${String(sequence).padStart(3, '0')}`
}

async function generateMembershipNumber() {
  const existingNumbers = isDbConnected()
    ? [
      ...await Member.distinct('membershipNumber', { membershipNumber: /^EC-\d+$/i }),
      ...await MembershipNumberOverride.distinct('membershipNumber'),
    ]
    : [
      ...listMembers().map((member) => member.membershipNumber),
      ...listRosterMembershipNumberOverrides().map((override) => override.membershipNumber),
    ]
  const existingSequence = Math.max(
    BUILT_IN_MEMBER_COUNT,
    ...existingNumbers.map(getExistingSequence)
  )

  if (!isDbConnected()) {
    return formatMembershipNumber(nextLocalMembershipSequence(existingSequence))
  }

  try {
    await MembershipSequence.updateOne(
      { _id: SEQUENCE_ID },
      { $max: { value: existingSequence } },
      { upsert: true }
    )
  } catch (error) {
    if (error.code !== 11000) throw error
    await MembershipSequence.updateOne(
      { _id: SEQUENCE_ID },
      { $max: { value: existingSequence } }
    )
  }

  const counter = await MembershipSequence.findOneAndUpdate(
    { _id: SEQUENCE_ID },
    { $inc: { value: 1 } },
    { new: true }
  )
  if (!counter) throw new Error('Membership number sequence could not be initialized')

  return formatMembershipNumber(counter.value)
}

async function advanceMembershipSequence(membershipNumber) {
  const sequence = getExistingSequence(membershipNumber)
  if (!sequence || !isDbConnected()) return

  try {
    await MembershipSequence.updateOne(
      { _id: SEQUENCE_ID },
      { $max: { value: sequence } },
      { upsert: true }
    )
  } catch (error) {
    if (error.code !== 11000) throw error
    await MembershipSequence.updateOne(
      { _id: SEQUENCE_ID },
      { $max: { value: sequence } }
    )
  }
}

module.exports = { generateMembershipNumber, advanceMembershipSequence }
