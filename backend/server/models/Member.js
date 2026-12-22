const mongoose = require('mongoose')

const memberSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  phone: { type: String, default: '' },
  gender: { type: String, default: '' },
  chapter: { type: String, default: '' },
  yearsAtECI: { type: String, default: '' },
  yearOfCompletion: { type: String, default: '' },
  employment: { type: String, default: '' },
  profilePhotoData: { type: Buffer, select: false },
  profilePhotoMime: { type: String, default: '', select: false },
  profilePhotoStatus: { type: String, enum: ['none', 'pending', 'approved', 'rejected', 'unpublished'], default: 'none' },
  hasBusiness: { type: Boolean, default: false },
  businessName: { type: String, default: '' },
  businessDescription: { type: String, default: '' },
  businessWebsite: { type: String, default: '' },
  socialMediaLinks: { type: [String], default: [] },
  businessWhatsApp: { type: String, default: '' },
  membershipNumber: { type: String, default: '' },
  officialRosterId: { type: String, default: '' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
  officialRosterVersion: { type: String, default: '', select: false },
  confirmedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
})

memberSchema.pre('save', function() {
  this.updatedAt = new Date()
})

module.exports = mongoose.model('Member', memberSchema)
