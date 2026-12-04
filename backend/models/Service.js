const mongoose = require('mongoose');

const packageTierSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 400 },
    price: { type: Number, required: true, min: 5, max: 100000 },
    deliveryDays: { type: Number, required: true, min: 1, max: 365 },
    revisions: { type: Number, default: 1, min: 0, max: 99 },
    inclusions: { type: [String], default: [] },
  },
  { _id: false }
);

const serviceSchema = new mongoose.Schema(
  {
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Freelancer ID is required'],
    },
    title: {
      type: String,
      required: [true, 'Service title is required'],
      trim: true,
      minlength: [8, 'Service title must be at least 8 characters'],
      maxlength: [140, 'Service title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Service description is required'],
      trim: true,
      minlength: [20, 'Service description must be at least 20 characters'],
      maxlength: [4000, 'Service description cannot exceed 4000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    skills: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      default: [],
    },
    packages: {
      basic: { type: packageTierSchema, required: true },
      standard: { type: packageTierSchema, default: null },
      premium: { type: packageTierSchema, default: null },
    },
    status: {
      type: String,
      enum: ['published', 'draft', 'paused', 'removed'],
      default: 'published',
    },
    ordersCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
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

serviceSchema.index({ freelancerId: 1, status: 1 });
serviceSchema.index({ category: 1, status: 1, createdAt: -1 });
serviceSchema.index({ 'packages.basic.price': 1, 'packages.basic.deliveryDays': 1 });
serviceSchema.index({ title: 'text', description: 'text', skills: 'text', category: 'text' });

module.exports = mongoose.model('Service', serviceSchema);
