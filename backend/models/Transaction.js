const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    serviceTier: {
      type: String,
      enum: ['', 'basic', 'standard', 'premium'],
      default: '',
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    grossAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    platformFeePercent: {
      type: Number,
      default: 10,
      min: 0,
      max: 50,
    },
    platformFeeAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    netFreelancerAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
    },
    provider: {
      type: String,
      enum: ['gateway_unconfigured', 'razorpay', 'stripe_ready', 'razorpay_ready'],
      default: 'gateway_unconfigured',
    },
    providerReferenceId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpaySignatureVerified: {
      type: Boolean,
      default: false,
    },
    refundId: {
      type: String,
      default: '',
      trim: true,
    },
    payoutStatus: {
      type: String,
      enum: ['none', 'pending', 'released'],
      default: 'none',
    },
    releasedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: [
        'pending_gateway',
        'escrow_intent',
        'released',
        'refund_requested',
        'refunded',
        'disputed',
      ],
      default: 'pending_gateway',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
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

transactionSchema.index({ clientId: 1, createdAt: -1 });
transactionSchema.index({ freelancerId: 1, createdAt: -1 });
transactionSchema.index({ projectId: 1, status: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
