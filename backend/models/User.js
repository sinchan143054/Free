const mongoose = require('mongoose');

const educationSchema = new mongoose.Schema(
  {
    degree: { type: String, trim: true, maxlength: 120 },
    institution: { type: String, trim: true, maxlength: 140 },
    year: { type: String, trim: true, maxlength: 20 },
  },
  { _id: false }
);

const certificationSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 140 },
    issuer: { type: String, trim: true, maxlength: 140 },
    year: { type: String, trim: true, maxlength: 20 },
    credentialUrl: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const resumeSchema = new mongoose.Schema(
  {
    url: { type: String, default: '', trim: true },
    filename: { type: String, default: '', trim: true },
    originalName: { type: String, default: '', trim: true },
    mimeType: { type: String, default: '', trim: true },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      select: false,
    },
    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },
    role: {
      type: String,
      enum: {
        values: ['client', 'freelancer', 'admin'],
        message: 'Role must be client, freelancer, or admin',
      },
      required: [true, 'User role is required'],
    },
    profileImage: {
      type: String,
      default: '',
      trim: true,
    },
    title: {
      type: String,
      default: '',
      trim: true,
      maxlength: [120, 'Professional title cannot exceed 120 characters'],
    },
    companyName: {
      type: String,
      default: '',
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    primaryCategory: {
      type: String,
      default: '',
      trim: true,
      maxlength: [80, 'Category cannot exceed 80 characters'],
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2500, 'Biography cannot exceed 2500 characters'],
    },
    skills: {
      type: [String],
      default: [],
    },
    languages: {
      type: [String],
      default: ['English'],
    },
    experience: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1200, 'Experience cannot exceed 1200 characters'],
    },
    experienceLevel: {
      type: String,
      enum: ['entry', 'intermediate', 'expert'],
      default: 'intermediate',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    education: {
      type: [educationSchema],
      default: [],
    },
    certifications: {
      type: [certificationSchema],
      default: [],
    },
    resume: {
      type: resumeSchema,
      default: () => ({}),
    },
    hourlyRate: {
      type: Number,
      min: [0, 'Hourly rate cannot be negative'],
      default: 0,
    },
    availability: {
      type: String,
      enum: ['available', 'busy', 'unavailable'],
      default: 'available',
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    professionalLinks: {
      website: { type: String, default: '', trim: true },
      linkedin: { type: String, default: '', trim: true },
      github: { type: String, default: '', trim: true },
      portfolio: { type: String, default: '', trim: true },
    },
    savedProjects: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],
      default: [],
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
    termsAcceptedAt: {
      type: Date,
      default: null,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, availability: 1 });
userSchema.index({ skills: 1 });
userSchema.index({ primaryCategory: 1 });
userSchema.index({ name: 'text', title: 'text', bio: 'text', skills: 'text', primaryCategory: 'text' });

module.exports = mongoose.model('User', userSchema);
