const mongoose = require('mongoose')

const deletedRosterMemberSchema = new mongoose.Schema({
  membershipNumber: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
})

module.exports = mongoose.model('DeletedRosterMember', deletedRosterMemberSchema)
