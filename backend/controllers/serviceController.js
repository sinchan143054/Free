const Service = require('../models/Service');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { normalizeCategoryName } = require('../config/categories');
const { getFreelancerStatsMap } = require('../services/matchingService');

function sanitizePackageTier(tier, required = false) {
  if (!tier || (!tier.title && !tier.price)) {
    if (required) {
      throw new AppError('Basic package title, price, and delivery time are required.', 400);
    }
    return null;
  }
  const price = Number(tier.price);
  const deliveryDays = Number(tier.deliveryDays);
  if (Number.isNaN(price) || price < 50) {
    throw new AppError('Package price must be at least ₹50.', 400);
  }
  if (Number.isNaN(deliveryDays) || deliveryDays < 1) {
    throw new AppError('Delivery time must be at least 1 day.', 400);
  }
  const inclusions = Array.isArray(tier.inclusions)
    ? tier.inclusions.map((i) => String(i).trim()).filter(Boolean)
    : String(tier.inclusions || '')
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);

  return {
    title: String(tier.title || 'Standard Package').trim(),
    description: String(tier.description || '').trim(),
    price,
    deliveryDays,
    revisions: Math.max(0, Number(tier.revisions ?? 1) || 0),
    inclusions,
  };
}

const createService = asyncHandler(async (req, res) => {
  const { title, description, category, skills, images, packages, status } = req.body;

  if (!title || !description || !category) {
    throw new AppError('Title, description, and category are required.', 400);
  }

  const basic = sanitizePackageTier(packages?.basic, true);
  const standard = sanitizePackageTier(packages?.standard, false);
  const premium = sanitizePackageTier(packages?.premium, false);

  const skillList = Array.isArray(skills)
    ? skills.map((s) => String(s).trim()).filter(Boolean)
    : String(skills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const imageList = Array.isArray(images)
    ? images.map((i) => String(i).trim()).filter(Boolean)
    : String(images || '')
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);

  const service = await Service.create({
    freelancerId: req.user._id,
    title: String(title).trim(),
    description: String(description).trim(),
    category: normalizeCategoryName(category),
    skills: skillList,
    images: imageList,
    packages: { basic, standard, premium },
    status: status === 'draft' ? 'draft' : 'published',
  });

  await service.populate('freelancerId', 'name title profileImage location isVerified');

  res.status(201).json({
    success: true,
    message: service.status === 'draft' ? 'Service saved as draft.' : 'Service published!',
    service,
  });
});

const getServices = asyncHandler(async (req, res) => {
  const {
    q = '',
    category = '',
    skill = '',
    minPrice = '',
    maxPrice = '',
    maxDelivery = '',
    packageTier = '',
    sort = 'newest',
    page = 1,
    limit = 9,
  } = req.query;

  const filter = { status: 'published' };

  if (q && String(q).trim()) {
    const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { skills: regex }, { category: regex }];
  }

  if (category && category !== 'All') {
    const normalized = normalizeCategoryName(category);
    filter.category = new RegExp(
      `^${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
  }

  if (skill && String(skill).trim()) {
    const terms = String(skill)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (terms.length) {
      filter.skills = {
        $in: terms.map((t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
      };
    }
  }

  if (minPrice !== '' || maxPrice !== '') {
    filter['packages.basic.price'] = {};
    if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      filter['packages.basic.price'].$gte = Number(minPrice);
    }
    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      filter['packages.basic.price'].$lte = Number(maxPrice);
    }
  }

  if (maxDelivery !== '' && !Number.isNaN(Number(maxDelivery))) {
    filter['packages.basic.deliveryDays'] = { $lte: Number(maxDelivery) };
  }

  if (packageTier === 'standard') {
    filter['packages.standard'] = { $ne: null };
  } else if (packageTier === 'premium') {
    filter['packages.premium'] = { $ne: null };
  }

  let sortObj = { createdAt: -1 };
  if (sort === 'price_low') sortObj = { 'packages.basic.price': 1 };
  else if (sort === 'price_high') sortObj = { 'packages.basic.price': -1 };
  else if (sort === 'fast_delivery') sortObj = { 'packages.basic.deliveryDays': 1 };
  else if (sort === 'popular') sortObj = { ordersCount: -1, createdAt: -1 };

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 9));
  const skip = (pageNum - 1) * limitNum;

  const [services, total] = await Promise.all([
    Service.find(filter)
      .populate('freelancerId', 'name title profileImage location isVerified')
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Service.countDocuments(filter),
  ]);

  const freelancerIds = services.map((s) => s.freelancerId?._id).filter(Boolean);
  const statsMap = await getFreelancerStatsMap(freelancerIds);

  const enriched = services.map((s) => {
    const fId = s.freelancerId?._id?.toString();
    const stats = (fId && statsMap.get(fId)) || {
      averageRating: 0,
      totalReviews: 0,
      completedProjects: 0,
    };
    return {
      ...s,
      freelancerStats: stats,
    };
  });

  res.status(200).json({
    success: true,
    services: enriched,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
});

const getMyServices = asyncHandler(async (req, res) => {
  const services = await Service.find({
    freelancerId: req.user._id,
    status: { $ne: 'removed' },
  })
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    services,
  });
});

const getServiceById = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id)
    .populate(
      'freelancerId',
      'name title bio skills location profileImage hourlyRate availability isVerified'
    )
    .lean();

  if (!service || service.status === 'removed') {
    throw new AppError('Service not found.', 404);
  }

  const isOwner =
    req.user && service.freelancerId?._id?.toString() === req.user._id.toString();
  if (service.status === 'draft' && !isOwner) {
    throw new AppError('This service draft is private.', 403);
  }

  const statsMap = service.freelancerId?._id
    ? await getFreelancerStatsMap([service.freelancerId._id])
    : new Map();
  const freelancerStats = statsMap.get(service.freelancerId?._id?.toString()) || {
    averageRating: 0,
    totalReviews: 0,
    completedProjects: 0,
  };

  res.status(200).json({
    success: true,
    service: {
      ...service,
      freelancerStats,
    },
  });
});

const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service || service.status === 'removed') {
    throw new AppError('Service not found.', 404);
  }
  if (service.freelancerId.toString() !== req.user._id.toString()) {
    throw new AppError('You can only edit your own service listings.', 403);
  }

  if (req.body.title !== undefined) service.title = String(req.body.title).trim();
  if (req.body.description !== undefined) service.description = String(req.body.description).trim();
  if (req.body.category !== undefined) service.category = normalizeCategoryName(req.body.category);
  if (req.body.status && ['published', 'draft', 'paused'].includes(req.body.status)) {
    service.status = req.body.status;
  }
  if (req.body.skills !== undefined) {
    service.skills = Array.isArray(req.body.skills)
      ? req.body.skills.map((s) => String(s).trim()).filter(Boolean)
      : String(req.body.skills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  }
  if (req.body.images !== undefined) {
    service.images = Array.isArray(req.body.images)
      ? req.body.images.map((i) => String(i).trim()).filter(Boolean)
      : String(req.body.images || '')
          .split(',')
          .map((i) => i.trim())
          .filter(Boolean);
  }
  if (req.body.packages) {
    if (req.body.packages.basic) {
      service.packages.basic = sanitizePackageTier(req.body.packages.basic, true);
    }
    if (req.body.packages.standard !== undefined) {
      service.packages.standard = sanitizePackageTier(req.body.packages.standard, false);
    }
    if (req.body.packages.premium !== undefined) {
      service.packages.premium = sanitizePackageTier(req.body.packages.premium, false);
    }
  }

  await service.save();

  res.status(200).json({
    success: true,
    message: 'Service updated successfully.',
    service,
  });
});

const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found.', 404);
  }
  if (service.freelancerId.toString() !== req.user._id.toString()) {
    throw new AppError('You can only delete your own service listings.', 403);
  }

  await service.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Service listing deleted.',
  });
});

module.exports = {
  createService,
  getServices,
  getMyServices,
  getServiceById,
  updateService,
  deleteService,
};
