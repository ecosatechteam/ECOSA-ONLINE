const mongoose = require('mongoose')

const membershipSequenceSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  value: { type: Number, required: true, default: 20 },
}, { versionKey: false })

module.exports = mongoose.model('MembershipSequence', membershipSequenceSchema)
