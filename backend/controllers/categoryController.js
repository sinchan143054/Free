const Category = require('../models/Category');
const Project = require('../models/Project');
const Service = require('../models/Service');
const User = require('../models/User');
const { DEFAULT_CATEGORIES, INDIAN_LOCATIONS, WORK_ARRANGEMENTS, slugifyCategory } = require('../config/categories');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

async function ensureDefaultCategories() {
  const existing = await Category.find().select('slug subdomains').lean();
  if (existing.length === 0) {
    await Category.insertMany(DEFAULT_CATEGORIES, { ordered: false }).catch(() => {});
    return;
  }
  const existingSlugs = new Set(existing.map((c) => c.slug));
  const missing = DEFAULT_CATEGORIES.filter((c) => !existingSlugs.has(c.slug));
  if (missing.length > 0) {
    await Category.insertMany(missing, { ordered: false }).catch(() => {});
  }
  // Backfill subdomains on existing default categories that don't have them yet
  const bySlug = new Map(DEFAULT_CATEGORIES.map((c) => [c.slug, c]));
  const bulkOps = [];
  for (const cat of existing) {
    if ((!cat.subdomains || cat.subdomains.length === 0) && bySlug.has(cat.slug)) {
      bulkOps.push({
        updateOne: {
          filter: { _id: cat._id },
          update: { $set: { subdomains: bySlug.get(cat.slug).subdomains || [] } },
        },
      });
    }
  }
  if (bulkOps.length > 0) {
    await Category.bulkWrite(bulkOps).catch(() => {});
  }
}

const getCategories = asyncHandler(async (_req, res) => {
  await ensureDefaultCategories();
  const categories = await Category.find({ isActive: true }).sort({ group: 1, name: 1 }).lean();

  const [projectCounts, serviceCounts] = await Promise.all([
    Project.aggregate([
      { $match: { status: 'Open', visibility: 'public' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Service.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);

  const projMap = new Map(projectCounts.map((c) => [String(c._id).toLowerCase(), c.count]));
  const svcMap = new Map(serviceCounts.map((c) => [String(c._id).toLowerCase(), c.count]));

  const enriched = categories.map((cat) => ({
    ...cat,
    openProjectsCount: projMap.get(cat.name.toLowerCase()) || 0,
    publishedServicesCount: svcMap.get(cat.name.toLowerCase()) || 0,
  }));

  res.status(200).json({
    success: true,
    categories: enriched,
    indianLocations: INDIAN_LOCATIONS,
    workArrangements: WORK_ARRANGEMENTS,
  });
});

const getCategoryBySlug = asyncHandler(async (req, res) => {
  await ensureDefaultCategories();
  const slug = String(req.params.slug || '').toLowerCase();

  let category = await Category.findOne({ slug, isActive: true }).lean();
  if (!category) {
    // Try matching by normalized name
    const all = await Category.find({ isActive: true }).lean();
    category = all.find((c) => slugifyCategory(c.name) === slug);
  }
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  const catRegex = new RegExp(
    `^${category.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i'
  );

  const [projects, services, freelancers] = await Promise.all([
    Project.find({ category: catRegex, status: 'Open', visibility: 'public' })
      .populate('clientId', 'name companyName location profileImage isVerified')
      .sort({ createdAt: -1 })
      .limit(9)
      .lean(),
    Service.find({ category: catRegex, status: 'published' })
      .populate('freelancerId', 'name title profileImage location isVerified')
      .sort({ createdAt: -1 })
      .limit(9)
      .lean(),
    User.find({
      role: 'freelancer',
      isSuspended: { $ne: true },
      $or: [
        { primaryCategory: catRegex },
        { skills: { $in: category.suggestedSkills || [] } },
      ],
    })
      .select('name title primaryCategory bio skills hourlyRate availability location profileImage isVerified')
      .limit(9)
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    category,
    projects,
    services,
    freelancers,
  });
});

module.exports = {
  ensureDefaultCategories,
  getCategories,
  getCategoryBySlug,
};
