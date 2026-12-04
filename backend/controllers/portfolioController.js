const Portfolio = require('../models/Portfolio');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { normalizeCategoryName } = require('../config/categories');

const getFreelancerPortfolios = asyncHandler(async (req, res) => {
  const items = await Portfolio.find({ freelancerId: req.params.freelancerId })
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    portfolios: items,
  });
});

const createPortfolioItem = asyncHandler(async (req, res) => {
  const { title, category = '', description, projectLink, technologies, imageUrl } = req.body;

  if (!title || !description) {
    throw new AppError('Portfolio title and description are required.', 400);
  }

  const techList = Array.isArray(technologies)
    ? technologies
    : String(technologies || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

  const item = await Portfolio.create({
    freelancerId: req.user._id,
    title,
    category: normalizeCategoryName(category),
    description,
    projectLink: projectLink || '',
    technologies: techList,
    imageUrl: imageUrl || '',
  });

  res.status(201).json({
    success: true,
    message: 'Portfolio item added successfully.',
    portfolio: item,
  });
});

const updatePortfolioItem = asyncHandler(async (req, res) => {
  const item = await Portfolio.findById(req.params.id);
  if (!item) {
    throw new AppError('Portfolio item not found.', 404);
  }
  if (item.freelancerId.toString() !== req.user._id.toString()) {
    throw new AppError('You can only edit your own portfolio items.', 403);
  }

  if (req.body.title !== undefined) item.title = req.body.title;
  if (req.body.category !== undefined) item.category = normalizeCategoryName(req.body.category);
  if (req.body.description !== undefined) item.description = req.body.description;
  if (req.body.projectLink !== undefined) item.projectLink = req.body.projectLink;
  if (req.body.imageUrl !== undefined) item.imageUrl = req.body.imageUrl;
  if (req.body.technologies !== undefined) {
    item.technologies = Array.isArray(req.body.technologies)
      ? req.body.technologies
      : String(req.body.technologies || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
  }

  await item.save();

  res.status(200).json({
    success: true,
    message: 'Portfolio item updated.',
    portfolio: item,
  });
});

const deletePortfolioItem = asyncHandler(async (req, res) => {
  const item = await Portfolio.findById(req.params.id);
  if (!item) {
    throw new AppError('Portfolio item not found.', 404);
  }

  if (item.freelancerId.toString() !== req.user._id.toString()) {
    throw new AppError('You can only delete your own portfolio items.', 403);
  }

  await item.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Portfolio item removed.',
  });
});

module.exports = {
  getFreelancerPortfolios,
  createPortfolioItem,
  updatePortfolioItem,
  deletePortfolioItem,
};
