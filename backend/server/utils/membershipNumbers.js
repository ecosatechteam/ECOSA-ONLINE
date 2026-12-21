const Member = require('../models/Member')
const MembershipSequence = require('../models/MembershipSequence')
const { isDbConnected, listMembers, nextLocalMembershipSequence } = require('./store')

const SEQUENCE_ID = 'membership-number'
const BUILT_IN_MEMBER_COUNT = 20

function getExistingSequence(membershipNumber) {
  const match = String(membershipNumber || '').match(/^EC-(\d{3})$/)
  return match ? Number(match[1]) : 0
}

function formatMembershipNumber(sequence) {
  return `EC-${String(sequence).padStart(3, '0')}`
}

async function generateMembershipNumber() {
  const existingNumbers = isDbConnected()
    ? await Member.distinct('membershipNumber', { membershipNumber: /^EC-\d{3}$/ })
    : listMembers().map((member) => member.membershipNumber)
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

module.exports = { generateMembershipNumber }
