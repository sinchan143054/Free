const User = require('../models/User');
const Project = require('../models/Project');
const Service = require('../models/Service');
const Category = require('../models/Category');
const Report = require('../models/Report');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { slugifyCategory } = require('../config/categories');
const { ensureDefaultCategories } = require('./categoryController');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

const getAdminOverview = asyncHandler(async (_req, res) => {
  await ensureDefaultCategories();
  const [
    usersCount,
    projectsCount,
    servicesCount,
    disputedCount,
    openReportsCount,
    recentLogs,
  ] = await Promise.all([
    User.countDocuments(),
    Project.countDocuments(),
    Service.countDocuments(),
    Project.countDocuments({ status: 'Disputed' }),
    Report.countDocuments({ status: 'open' }),
    AuditLog.find().sort({ createdAt: -1 }).limit(20).populate('actorId', 'name email role').lean(),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      usersCount,
      projectsCount,
      servicesCount,
      disputedCount,
      openReportsCount,
    },
    recentLogs,
  });
});

const listUsers = asyncHandler(async (req, res) => {
  const { q = '', role = '' } = req.query;
  const filter = {};
  if (role && role !== 'All') filter.role = role;
  if (q && String(q).trim()) {
    const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  res.status(200).json({ success: true, users });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { isVerified, isSuspended } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found.', 404);
  if (user._id.toString() === req.user._id.toString() && isSuspended === true) {
    throw new AppError('Administrators cannot suspend their own account.', 400);
  }

  if (typeof isVerified === 'boolean') user.isVerified = isVerified;
  if (typeof isSuspended === 'boolean') user.isSuspended = isSuspended;
  await user.save();

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'admin_user_moderated',
    entityType: 'User',
    entityId: user._id,
    details: `isVerified=${user.isVerified}, isSuspended=${user.isSuspended}`,
  });

  await createNotification({
    recipientId: user._id,
    title: 'Account Status Updated',
    message: user.isSuspended
      ? 'Your account has been temporarily suspended by an administrator.'
      : user.isVerified
      ? 'Your account has been verified by Freelancer Trust & Safety.'
      : 'Your account status was updated by an administrator.',
    type: 'account_notice',
  });

  res.status(200).json({ success: true, user });
});

const createCategory = asyncHandler(async (req, res) => {
  const {
    name,
    group = 'General Services',
    description = '',
    subdomains = [],
    suggestedSkills = [],
    imageUrl = '',
  } = req.body;
  if (!name || !String(name).trim()) {
    throw new AppError('Category name is required.', 400);
  }
  const cleanName = String(name).trim();
  const slug = slugifyCategory(cleanName);
  const existing = await Category.findOne({ $or: [{ slug }, { name: cleanName }] });
  if (existing) {
    throw new AppError('A category with this name already exists.', 409);
  }

  const normalizedSubdomains = (
    Array.isArray(subdomains)
      ? subdomains
      : String(subdomains || '')
          .split(',')
          .map((s) => s.trim())
  )
    .filter(Boolean)
    .map((item) => {
      const subName = typeof item === 'string' ? item.trim() : String(item?.name || '').trim();
      return subName ? { name: subName, slug: slugifyCategory(subName) } : null;
    })
    .filter(Boolean);

  const category = await Category.create({
    name: cleanName,
    slug,
    group,
    description,
    subdomains: normalizedSubdomains,
    suggestedSkills: Array.isArray(suggestedSkills)
      ? suggestedSkills
      : String(suggestedSkills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
    imageUrl,
  });

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'category_created',
    entityType: 'Category',
    entityId: category._id,
    details: category.name,
  });

  res.status(201).json({ success: true, category });
});

const updateCategory = asyncHandler(async (req, res) => {
  const cat = await Category.findById(req.params.id);
  if (!cat) throw new AppError('Category not found.', 404);

  const { name, group, description, subdomains, suggestedSkills, imageUrl, isActive } = req.body;
  if (name && String(name).trim()) {
    cat.name = String(name).trim();
    cat.slug = slugifyCategory(cat.name);
  }
  if (group !== undefined) cat.group = String(group).trim();
  if (description !== undefined) cat.description = String(description).trim();
  if (imageUrl !== undefined) cat.imageUrl = String(imageUrl).trim();
  if (typeof isActive === 'boolean') cat.isActive = isActive;

  if (subdomains !== undefined) {
    const arr = Array.isArray(subdomains)
      ? subdomains
      : String(subdomains || '')
          .split(',')
          .map((s) => s.trim());
    cat.subdomains = arr
      .map((item) => {
        const subName = typeof item === 'string' ? item.trim() : String(item?.name || '').trim();
        return subName ? { name: subName, slug: slugifyCategory(subName) } : null;
      })
      .filter(Boolean);
  }

  if (suggestedSkills !== undefined) {
    cat.suggestedSkills = Array.isArray(suggestedSkills)
      ? suggestedSkills
      : String(suggestedSkills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  }

  await cat.save();
  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'category_updated',
    entityType: 'Category',
    entityId: cat._id,
    details: cat.name,
  });

  res.status(200).json({ success: true, category: cat });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const cat = await Category.findById(req.params.id);
  if (!cat) throw new AppError('Category not found.', 404);
  cat.isActive = false;
  await cat.save();
  res.status(200).json({ success: true, message: 'Category deactivated.' });
});

const listServicesForModeration = asyncHandler(async (_req, res) => {
  const services = await Service.find()
    .populate('freelancerId', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({ success: true, services });
});

const moderateService = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['published', 'paused', 'removed'].includes(status)) {
    throw new AppError('Status must be published, paused, or removed.', 400);
  }
  const service = await Service.findById(req.params.id);
  if (!service) throw new AppError('Service not found.', 404);
  service.status = status;
  await service.save();

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'service_moderated',
    entityType: 'Service',
    entityId: service._id,
    details: `status=${status}`,
  });

  res.status(200).json({ success: true, service });
});

const listDisputes = asyncHandler(async (_req, res) => {
  const projects = await Project.find({ status: 'Disputed' })
    .populate('clientId', 'name email')
    .populate('assignedFreelancerId', 'name email')
    .sort({ updatedAt: -1 })
    .lean();
  res.status(200).json({ success: true, disputes: projects });
});

const resolveDispute = asyncHandler(async (req, res) => {
  const { resolutionStatus = 'Completed', resolutionNote = '' } = req.body;
  if (!['Completed', 'Cancelled', 'In Progress'].includes(resolutionStatus)) {
    throw new AppError('Invalid resolution status.', 400);
  }

  const project = await Project.findById(req.params.id);
  if (!project) throw new AppError('Project not found.', 404);

  project.status = resolutionStatus;
  project.dispute.status = 'resolved';
  project.dispute.resolutionNote = String(resolutionNote).trim();
  project.dispute.resolvedBy = req.user._id;
  project.dispute.resolvedAt = new Date();
  project.auditTrail.push({
    action: 'dispute_resolved',
    actorId: req.user._id,
    actorRole: req.user.role,
    note: `Resolved as ${resolutionStatus}: ${resolutionNote}`,
  });
  await project.save();

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'dispute_resolved',
    entityType: 'Project',
    entityId: project._id,
    details: resolutionStatus,
  });

  res.status(200).json({ success: true, project });
});

const createReport = asyncHandler(async (req, res) => {
  const { targetType, targetId, reason } = req.body;
  if (!targetType || !targetId || !reason) {
    throw new AppError('Target type, target ID, and reason are required.', 400);
  }
  const report = await Report.create({
    reporterId: req.user._id,
    targetType,
    targetId,
    reason,
  });
  res.status(201).json({ success: true, message: 'Report submitted for Trust & Safety review.', report });
});

const listReports = asyncHandler(async (_req, res) => {
  const reports = await Report.find()
    .populate('reporterId', 'name email role')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({ success: true, reports });
});

const updateReportStatus = asyncHandler(async (req, res) => {
  const { status, adminNote = '' } = req.body;
  if (!['reviewed', 'resolved', 'dismissed'].includes(status)) {
    throw new AppError('Invalid report status.', 400);
  }
  const report = await Report.findById(req.params.id);
  if (!report) throw new AppError('Report not found.', 404);
  report.status = status;
  report.adminNote = adminNote;
  report.reviewedBy = req.user._id;
  await report.save();
  res.status(200).json({ success: true, report });
});

module.exports = {
  getAdminOverview,
  listUsers,
  updateUserStatus,
  createCategory,
  updateCategory,
  deleteCategory,
  listServicesForModeration,
  moderateService,
  listDisputes,
  resolveDispute,
  createReport,
  listReports,
  updateReportStatus,
};
