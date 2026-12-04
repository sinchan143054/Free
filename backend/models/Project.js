const mongoose = require('mongoose');
const { DEFAULT_CATEGORIES } = require('../config/categories');

const PROJECT_CATEGORIES = DEFAULT_CATEGORIES.map((c) => c.name);

const PROJECT_STATUSES = [
  'Draft',
  'Open',
  'Assigned',
  'Contract Confirmed',
  'In Progress',
  'Milestone Submitted',
  'Submitted for Review',
  'Revision Requested',
  'Completed',
  'Cancelled',
  'Expired',
  'Disputed',
];

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    url: { type: String, required: true, trim: true, maxlength: 1000 },
    size: { type: Number, default: 0 },
  },
  { _id: false }
);

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    amount: { type: Number, required: true, min: 1 },
    dueDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'submitted', 'revision_requested', 'approved'],
      default: 'pending',
    },
    deliverableNote: { type: String, default: '', trim: true, maxlength: 1500 },
    deliverableUrl: { type: String, default: '', trim: true, maxlength: 1000 },
    revisionFeedback: { type: String, default: '', trim: true, maxlength: 1000 },
    submittedAt: { type: Date, default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true, maxlength: 80 },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, default: 'system' },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [6000, 'Description cannot exceed 6000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [80, 'Category cannot exceed 80 characters'],
    },
    subdomain: {
      type: String,
      default: '',
      trim: true,
      maxlength: [80, 'Subdomain cannot exceed 80 characters'],
    },
    location: {
      type: String,
      default: 'Remote (Pan-India)',
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    workArrangement: {
      type: String,
      enum: ['remote', 'hybrid', 'onsite', 'online'],
      default: 'remote',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    requiredSkills: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one required skill must be specified',
      },
    },
    budget: {
      type: Number,
      required: [true, 'Budget is required'],
      min: [10, 'Budget must be at least ₹10'],
      max: [50000000, 'Budget cannot exceed ₹5,00,00,000'],
    },
    paymentModel: {
      type: String,
      enum: ['fixed', 'hourly'],
      default: 'fixed',
    },
    experienceLevel: {
      type: String,
      enum: ['entry', 'intermediate', 'expert'],
      default: 'intermediate',
    },
    duration: {
      type: String,
      required: [true, 'Estimated duration is required'],
      trim: true,
      maxlength: [80, 'Duration cannot exceed 80 characters'],
    },
    deadline: {
      type: Date,
      required: [true, 'Deadline is required'],
    },
    visibility: {
      type: String,
      enum: ['public', 'invite_only'],
      default: 'public',
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    milestones: {
      type: [milestoneSchema],
      default: [],
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Client ID is required'],
    },
    assignedFreelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    selectedProposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Proposal',
      default: null,
    },
    contractConfirmedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Open',
    },
    progressPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    progressNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Progress note cannot exceed 1000 characters'],
    },
    dispute: {
      reason: { type: String, default: '', trim: true, maxlength: 1500 },
      status: { type: String, enum: ['none', 'open', 'resolved'], default: 'none' },
      openedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      openedAt: { type: Date, default: null },
      resolutionNote: { type: String, default: '', trim: true, maxlength: 1500 },
      resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      resolvedAt: { type: Date, default: null },
    },
    auditTrail: {
      type: [auditEntrySchema],
      default: [],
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

projectSchema.index({ clientId: 1, status: 1 });
projectSchema.index({ assignedFreelancerId: 1, status: 1 });
projectSchema.index({ category: 1, subdomain: 1, status: 1, createdAt: -1 });
projectSchema.index({ location: 1, workArrangement: 1 });
projectSchema.index({ requiredSkills: 1 });
projectSchema.index({ budget: 1 });
projectSchema.index({ title: 'text', description: 'text', requiredSkills: 'text', category: 'text' });

module.exports = mongoose.model('Project', projectSchema);
module.exports.PROJECT_CATEGORIES = PROJECT_CATEGORIES;
module.exports.PROJECT_STATUSES = PROJECT_STATUSES;
