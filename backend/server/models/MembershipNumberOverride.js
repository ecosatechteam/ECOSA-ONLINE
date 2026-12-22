const mongoose = require('mongoose')

const membershipNumberOverrideSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  membershipNumber: { type: String, required: true },
  updatedAt: { type: Date, default: Date.now },
}, { versionKey: false })

membershipNumberOverrideSchema.index({ membershipNumber: 1 }, { unique: true })

module.exports = mongoose.model('MembershipNumberOverride', membershipNumberOverrideSchema)
