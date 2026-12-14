const mongoose = require('mongoose')

const managedContentSchema = new mongoose.Schema({
  contentType: { type: String, required: true },
  recordId: { type: String, required: true },
  data: { type: mongoose.Schema.Types.Mixed, default: null },
  deleted: { type: Boolean, default: false },
}, { timestamps: true })

managedContentSchema.index({ contentType: 1, recordId: 1 }, { unique: true })

module.exports = mongoose.model('ManagedContent', managedContentSchema)
