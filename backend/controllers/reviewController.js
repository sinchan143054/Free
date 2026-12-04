const Review = require('../models/Review');
const Project = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notificationService');

const createReview = asyncHandler(async (req, res) => {
  const { projectId, rating, comment } = req.body;

  if (!projectId || !rating || !comment) {
    throw new AppError('Project ID, rating, and comment are required.', 400);
  }

  const numRating = Number(rating);
  if (Number.isNaN(numRating) || numRating < 1 || numRating > 5) {
    throw new AppError('Rating must be a number between 1 and 5.', 400);
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can submit a review.', 403);
  }

  if (project.status !== 'Completed') {
    throw new AppError('Reviews can only be submitted after the project is Completed.', 400);
  }

  if (!project.assignedFreelancerId) {
    throw new AppError('No freelancer was assigned to this project.', 400);
  }

  const existing = await Review.findOne({ projectId: project._id });
  if (existing) {
    throw new AppError('You have already reviewed this completed project.', 409);
  }

  const review = await Review.create({
    projectId: project._id,
    clientId: req.user._id,
    freelancerId: project.assignedFreelancerId,
    rating: numRating,
    comment,
  });

  await review.populate('clientId', 'name companyName profileImage');
  await review.populate('projectId', 'title category');

  await createNotification({
    recipientId: project.assignedFreelancerId,
    title: 'New Client Review Received',
    message: `${req.user.name} left a ${numRating}-star review on "${project.title}".`,
    type: 'review_received',
    relatedProjectId: project._id,
    link: `/freelancers/${project.assignedFreelancerId}`,
  });

  res.status(201).json({
    success: true,
    message: 'Review submitted successfully.',
    review,
  });
});

const getFreelancerReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ freelancerId: req.params.freelancerId })
    .populate('clientId', 'name companyName profileImage')
    .populate('projectId', 'title category budget')
    .sort({ createdAt: -1 })
    .lean();

  const averageRating = reviews.length
    ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
    : 0;

  res.status(200).json({
    success: true,
    reviews,
    averageRating,
    totalReviews: reviews.length,
  });
});

const getHighlightReviews = asyncHandler(async (_req, res) => {
  const reviews = await Review.find({ rating: { $gte: 4 } })
    .populate('clientId', 'name companyName title location profileImage')
    .populate('freelancerId', 'name title primaryCategory profileImage')
    .populate('projectId', 'title category')
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();

  res.status(200).json({
    success: true,
    reviews,
  });
});

module.exports = {
  createReview,
  getFreelancerReviews,
  getHighlightReviews,
};
