const mongoose = require('mongoose');
const { attachmentSchema } = require('./attachment');

/**
 * A safeguarding document (PDF) added through the admin and shown on the website's Safeguarding page.
 * attachments[0] is the PDF; an image attachment, if any, is its cover (a picture of the first page).
 */
const safeguardingDocSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please add a title.'],
      trim: true,
      minlength: [3, 'The title needs at least 3 characters.'],
      maxlength: [200, 'The title cannot be longer than 200 characters.'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'The description cannot be longer than 200 characters.'],
      default: '',
    },
    pages: { type: Number, min: 0, max: 10000 },
    attachments: {
      type: [attachmentSchema],
      validate: {
        validator: (list) => Array.isArray(list) && list.some((a) => a.kind === 'pdf'),
        message: 'Please upload the PDF document.',
      },
    },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

safeguardingDocSchema.pre('save', function (next) {
  if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  next();
});

safeguardingDocSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model('SafeguardingDoc', safeguardingDocSchema);
