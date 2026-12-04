const User = require('../models/User');
const Portfolio = require('../models/Portfolio');
const Service = require('../models/Service');
const Review = require('../models/Review');
const Project = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getFreelancerStatsMap } = require('../services/matchingService');
const { computeProfileCompletion } = require('./authController');
const { normalizeCategoryName } = require('../config/categories');

function normalizeStringList(input) {
  const arr = Array.isArray(input)
    ? input
    : String(input || '')
        .split(',')
        .map((s) => s.trim());
  const seen = new Set();
  const result = [];
  for (const s of arr) {
    const cleaned = String(s || '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

const getFreelancers = asyncHandler(async (req, res) => {
  const {
    q = '',
    skill = '',
    category = '',
    minRate = '',
    maxRate = '',
    experienceLevel = '',
    availability = '',
    minRating = '',
    sort = 'rating',
    page = 1,
    limit = 9,
  } = req.query;

  const filter = { role: 'freelancer', isSuspended: { $ne: true } };

  if (q && String(q).trim()) {
    const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { name: regex },
      { title: regex },
      { bio: regex },
      { skills: regex },
      { primaryCategory: regex },
      { location: regex },
    ];
  }

  if (category && category !== 'All') {
    const normalizedCat = normalizeCategoryName(category);
    filter.primaryCategory = new RegExp(
      `^${normalizedCat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
  }

  if (experienceLevel && experienceLevel !== 'All') {
    filter.experienceLevel = experienceLevel;
  }

  if (availability && availability !== 'All') {
    filter.availability = availability;
  }

  if (minRate !== '' || maxRate !== '') {
    filter.hourlyRate = {};
    if (minRate !== '' && !Number.isNaN(Number(minRate))) {
      filter.hourlyRate.$gte = Number(minRate);
    }
    if (maxRate !== '' && !Number.isNaN(Number(maxRate))) {
      filter.hourlyRate.$lte = Number(maxRate);
    }
  }

  if (skill && String(skill).trim()) {
    const skillTerms = String(skill)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (skillTerms.length) {
      filter.skills = {
        $in: skillTerms.map(
          (term) => new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
        ),
      };
    }
  }

  const allMatches = await User.find(filter)
    .select(
      'name profileImage title primaryCategory bio skills languages experience experienceLevel education hourlyRate availability location professionalLinks isVerified isDemo createdAt'
    )
    .sort({ createdAt: -1 })
    .lean();

  const statsMap = await getFreelancerStatsMap(allMatches.map((f) => f._id));

  let enriched = allMatches.map((f) => {
    const stats = statsMap.get(f._id.toString()) || {
      averageRating: 0,
      totalReviews: 0,
      completedProjects: 0,
    };
    return { ...f, ...stats };
  });

  if (minRating !== '' && !Number.isNaN(Number(minRating)) && Number(minRating) > 0) {
    enriched = enriched.filter((f) => (f.averageRating || 0) >= Number(minRating));
  }

  if (sort === 'rate_low') {
    enriched.sort((a, b) => (a.hourlyRate || 0) - (b.hourlyRate || 0));
  } else if (sort === 'rate_high') {
    enriched.sort((a, b) => (b.hourlyRate || 0) - (a.hourlyRate || 0));
  } else if (sort === 'completed') {
    enriched.sort((a, b) => (b.completedProjects || 0) - (a.completedProjects || 0));
  } else if (sort === 'newest') {
    enriched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else {
    enriched.sort((a, b) => {
      if ((b.averageRating || 0) !== (a.averageRating || 0)) {
        return (b.averageRating || 0) - (a.averageRating || 0);
      }
      return (b.completedProjects || 0) - (a.completedProjects || 0);
    });
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 9));
  const total = enriched.length;
  const paged = enriched.slice((pageNum - 1) * limitNum, pageNum * limitNum);

  res.status(200).json({
    success: true,
    freelancers: paged,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
});

const getUserProfileById = asyncHandler(async (req, res) => {
  const isSelfOrAdmin =
    req.user &&
    (req.user._id.toString() === req.params.id || req.user.role === 'admin');

  const user = await User.findById(req.params.id)
    .select(
      isSelfOrAdmin
        ? '-passwordHash -passwordResetTokenHash -passwordResetExpiresAt'
        : '-passwordHash -passwordResetTokenHash -passwordResetExpiresAt -email -savedProjects -termsAcceptedAt'
    )
    .lean();
  if (!user || user.isSuspended) {
    throw new AppError('User profile not found.', 404);
  }

  const [portfolios, services, reviews, completedProjects] = await Promise.all([
    Portfolio.find({ freelancerId: user._id }).sort({ createdAt: -1 }).lean(),
    user.role === 'freelancer'
      ? Service.find({ freelancerId: user._id, status: 'published' })
          .sort({ createdAt: -1 })
          .lean()
      : Promise.resolve([]),
    Review.find({ freelancerId: user._id })
      .populate('clientId', 'name companyName profileImage')
      .populate('projectId', 'title category budget')
      .sort({ createdAt: -1 })
      .lean(),
    Project.find({
      ...(user.role === 'freelancer'
        ? { assignedFreelancerId: user._id, status: 'Completed' }
        : { clientId: user._id }),
    })
      .select('title category budget status createdAt')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const averageRating = reviews.length
    ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
    : 0;

  res.status(200).json({
    success: true,
    user: {
      ...user,
      averageRating,
      totalReviews: reviews.length,
      completedProjectsCount: completedProjects.length,
    },
    portfolios,
    services,
    reviews,
    completedProjects,
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const allowedFields = [
    'name',
    'title',
    'companyName',
    'bio',
    'experience',
    'experienceLevel',
    'hourlyRate',
    'availability',
    'location',
    'profileImage',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      user[field] =
        field === 'hourlyRate' ? Math.max(0, Number(req.body[field]) || 0) : req.body[field];
    }
  }

  if (req.body.primaryCategory !== undefined) {
    user.primaryCategory = normalizeCategoryName(req.body.primaryCategory);
  }

  if (req.body.skills !== undefined) {
    user.skills = normalizeStringList(req.body.skills);
  }

  if (req.body.languages !== undefined) {
    user.languages = normalizeStringList(req.body.languages);
  }

  if (Array.isArray(req.body.education)) {
    user.education = req.body.education
      .filter((e) => e && (e.degree || e.institution))
      .map((e) => ({
        degree: String(e.degree || '').trim(),
        institution: String(e.institution || '').trim(),
        year: String(e.year || '').trim(),
      }));
  }

  if (Array.isArray(req.body.certifications)) {
    user.certifications = req.body.certifications
      .filter((c) => c && (c.title || c.issuer))
      .map((c) => ({
        title: String(c.title || '').trim(),
        issuer: String(c.issuer || '').trim(),
        year: String(c.year || '').trim(),
        credentialUrl: String(c.credentialUrl || '').trim(),
      }));
  }

  if (req.body.professionalLinks && typeof req.body.professionalLinks === 'object') {
    user.professionalLinks = {
      website: String(req.body.professionalLinks.website || '').trim(),
      linkedin: String(req.body.professionalLinks.linkedin || '').trim(),
      github: String(req.body.professionalLinks.github || '').trim(),
      portfolio: String(req.body.professionalLinks.portfolio || '').trim(),
    };
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user,
    profileCompletion: computeProfileCompletion(user),
  });
});

const toggleSavedProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const project = await Project.findById(projectId).select('_id');
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  const user = await User.findById(req.user._id);
  const exists = user.savedProjects.some((id) => id.toString() === projectId);

  if (exists) {
    user.savedProjects = user.savedProjects.filter((id) => id.toString() !== projectId);
  } else {
    user.savedProjects.push(project._id);
  }

  await user.save();

  res.status(200).json({
    success: true,
    saved: !exists,
    savedProjects: user.savedProjects,
    message: !exists ? 'Project saved to your bookmarks.' : 'Removed from saved projects.',
  });
});

const getSavedProjects = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate({
      path: 'savedProjects',
      populate: { path: 'clientId', select: 'name companyName location profileImage' },
    })
    .lean();

  res.status(200).json({
    success: true,
    projects: user?.savedProjects || [],
  });
});

const uploadResumeHandler = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select a resume file (PDF, DOC, or DOCX) to upload.', 400);
  }
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found.', 404);

  const fileUrl = `/uploads/resumes/${req.file.filename}`;
  user.resume = {
    url: fileUrl,
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    uploadedAt: new Date(),
  };
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Resume uploaded successfully.',
    resume: user.resume,
    user,
  });
});

const uploadAvatarHandler = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select an image file (JPG, PNG, or WEBP) to upload.', 400);
  }
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found.', 404);

  const fileUrl = `/uploads/avatars/${req.file.filename}`;
  user.profileImage = fileUrl;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile picture updated successfully.',
    profileImage: fileUrl,
    user,
  });
});

const uploadDocumentHandler = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select a file to upload.', 400);
  }
  res.status(200).json({
    success: true,
    message: 'Document uploaded successfully.',
    file: {
      name: req.file.originalname,
      url: `/uploads/documents/${req.file.filename}`,
      size: req.file.size,
    },
  });
});

module.exports = {
  getFreelancers,
  getUserProfileById,
  updateProfile,
  uploadResumeHandler,
  uploadAvatarHandler,
  uploadDocumentHandler,
  toggleSavedProject,
  getSavedProjects,
};
