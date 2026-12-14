const mongoose = require('mongoose')

const adminSchema = new mongoose.Schema({
  name: { type: String, default: 'Admin' },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  resetTokenHash: { type: String, default: '', select: false },
  resetTokenExpiresAt: { type: Date, default: null, select: false },
  role: { type: String, default: 'admin' },
  createdAt: { type: Date, default: Date.now }
})

module.exports = mongoose.model('Admin', adminSchema)
