const mongoose = require('mongoose');
const { attachmentSchema } = require('./attachment');

/**
 * Shared shape for PDFs added through the admin and listed on the website
 * (Safeguarding documents, News Flash issues).
 * attachments: the PDF (kind "pdf", required) and, if made, a picture of its first page (kind "image").
 */
function pdfDocumentModel(modelName) {
  const schema = new mongoose.Schema(
    {
      title: {
        type: String,
        required: [true, 'Please add a title.'],
        trim: true,
        minlength: [3, 'The title needs at least 3 characters.'],
        maxlength: [200, 'The title cannot be longer than 200 characters.'],
      },
      /** Short line under the title, e.g. "Visitor register · 2 pages" or "January – March 2026". */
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

  schema.pre('save', function (next) {
    if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
      this.publishedAt = new Date();
    }
    next();
  });
  schema.index({ status: 1, createdAt: 1 });

  return mongoose.model(modelName, schema);
}

module.exports = { pdfDocumentModel };
