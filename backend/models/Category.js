const mongoose = require('mongoose');

const subdomainSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, lowercase: true, trim: true },
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    group: { type: String, default: 'General Services', trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 400 },
    subdomains: { type: [subdomainSchema], default: [] },
    suggestedSkills: { type: [String], default: [] },
    imageUrl: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

categorySchema.index({ isActive: 1, group: 1 });

module.exports = mongoose.model('Category', categorySchema);
