const mongoose = require('mongoose');

const portfolioSchema = new mongoose.Schema(
  {
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Freelancer ID is required'],
    },
    title: {
      type: String,
      required: [true, 'Portfolio project title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    category: {
      type: String,
      default: '',
      trim: true,
      maxlength: [80, 'Category cannot exceed 80 characters'],
    },
    description: {
      type: String,
      required: [true, 'Portfolio description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    projectLink: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Project link cannot exceed 500 characters'],
    },
    technologies: {
      type: [String],
      default: [],
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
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

portfolioSchema.index({ freelancerId: 1, createdAt: -1 });

module.exports = mongoose.model('Portfolio', portfolioSchema);
