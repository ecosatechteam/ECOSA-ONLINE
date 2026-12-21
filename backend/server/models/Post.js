const mongoose = require('mongoose')

const postSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  type: { type: String, enum: ['announcement', 'event', 'job'], default: 'announcement' },
  category: { type: String, default: 'announcement' },
  author: { type: String, default: 'ECOSA Admin' },
  authorEmail: { type: String, default: '' },
  media: { type: mongoose.Schema.Types.Mixed },
  eventType: { type: String, default: '' },
  actionLabel: { type: String, default: '' },
  amount: { type: Number, default: 0 },
  company: { type: String, default: '' },
  applyUrl: { type: String, default: '' },
  actionUrl: { type: String, default: '' },
  body: { type: String, default: '' },
  registerUrl: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  isPublished: { type: Boolean, default: true }
})

postSchema.pre('save', function() {
  this.updatedAt = new Date()
})

module.exports = mongoose.model('Post', postSchema)
