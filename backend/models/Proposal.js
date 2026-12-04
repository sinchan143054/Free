const mongoose = require('mongoose');

const PROPOSAL_STATUSES = ['pending', 'accepted', 'rejected', 'withdrawn'];

const supportingDocSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    url: { type: String, required: true, trim: true, maxlength: 1000 },
    size: { type: Number, default: 0 },
  },
  { _id: false }
);

const proposedMilestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    amount: { type: Number, required: true, min: 1 },
    duration: { type: String, default: '', trim: true, maxlength: 60 },
  },
  { _id: false }
);

const proposalSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Freelancer ID is required'],
    },
    coverLetter: {
      type: String,
      required: [true, 'Cover letter is required'],
      trim: true,
      minlength: [20, 'Cover letter must be at least 20 characters'],
      maxlength: [4000, 'Cover letter cannot exceed 4000 characters'],
    },
    proposedBudget: {
      type: Number,
      required: [true, 'Proposed budget is required'],
      min: [10, 'Proposed budget must be at least ₹10'],
      max: [50000000, 'Proposed budget cannot exceed ₹5,00,00,000'],
    },
    estimatedDuration: {
      type: String,
      required: [true, 'Estimated delivery duration is required'],
      trim: true,
      maxlength: [80, 'Estimated duration cannot exceed 80 characters'],
    },
    proposedMilestones: {
      type: [proposedMilestoneSchema],
      default: [],
    },
    resumeUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Resume URL cannot exceed 1000 characters'],
    },
    resumeName: {
      type: String,
      default: '',
      trim: true,
      maxlength: [180, 'Resume filename cannot exceed 180 characters'],
    },
    supportingDocs: {
      type: [supportingDocSchema],
      default: [],
    },
    isShortlisted: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: PROPOSAL_STATUSES,
      default: 'pending',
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

proposalSchema.index({ projectId: 1, freelancerId: 1 }, { unique: true });
proposalSchema.index({ freelancerId: 1, status: 1, createdAt: -1 });
proposalSchema.index({ projectId: 1, status: 1, isShortlisted: -1, createdAt: -1 });

module.exports = mongoose.model('Proposal', proposalSchema);
module.exports.PROPOSAL_STATUSES = PROPOSAL_STATUSES;
