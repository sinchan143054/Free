const Project = require('../models/Project');
const Proposal = require('../models/Proposal');
const Review = require('../models/Review');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { matchFreelancersForProject } = require('../services/matchingService');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { normalizeCategoryName } = require('../config/categories');

function normalizeSkillsList(skillsInput) {
  const arr = Array.isArray(skillsInput)
    ? skillsInput
    : String(skillsInput || '')
        .split(',')
        .map((s) => s.trim());
  const seen = new Set();
  const result = [];
  for (const item of arr) {
    const cleaned = String(item || '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

function sanitizeMilestones(milestones) {
  if (!Array.isArray(milestones)) return [];
  return milestones
    .filter((m) => m && m.title && Number(m.amount) >= 1)
    .map((m) => ({
      title: String(m.title).trim(),
      description: String(m.description || '').trim(),
      amount: Number(m.amount),
      dueDate: m.dueDate ? new Date(m.dueDate) : null,
      status: m.status || 'pending',
    }));
}

function sanitizeAttachments(attachments) {
  if (!Array.isArray(attachments)) return [];
  return attachments
    .filter((a) => a && a.name && a.url)
    .map((a) => ({
      name: String(a.name).trim(),
      url: String(a.url).trim(),
      size: Number(a.size) || 0,
    }));
}

const createProject = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category,
    subdomain = '',
    location = 'Remote (Pan-India)',
    workArrangement = 'remote',
    requiredSkills,
    budget,
    paymentModel,
    experienceLevel,
    duration,
    deadline,
    visibility,
    attachments,
    milestones,
    status,
  } = req.body;

  const skills = normalizeSkillsList(requiredSkills);
  if (!skills.length) {
    throw new AppError('Please specify at least one required skill.', 400);
  }

  const initialStatus = status === 'Draft' ? 'Draft' : 'Open';

  const project = await Project.create({
    title,
    description,
    category: normalizeCategoryName(category),
    subdomain: String(subdomain || '').trim(),
    location: String(location || 'Remote (Pan-India)').trim(),
    workArrangement: ['remote', 'hybrid', 'onsite', 'online'].includes(workArrangement)
      ? workArrangement
      : 'remote',
    requiredSkills: skills,
    budget: Number(budget),
    paymentModel: paymentModel || 'fixed',
    experienceLevel: experienceLevel || 'intermediate',
    duration,
    deadline,
    visibility: visibility || 'public',
    attachments: sanitizeAttachments(attachments),
    milestones: sanitizeMilestones(milestones),
    clientId: req.user._id,
    status: initialStatus,
    auditTrail: [
      {
        action: initialStatus === 'Draft' ? 'project_draft_created' : 'project_published',
        actorId: req.user._id,
        actorRole: req.user.role,
        note: `Project "${title}" created as ${initialStatus}`,
      },
    ],
  });

  await project.populate('clientId', 'name companyName title location profileImage isVerified');

  const suggestedFreelancers =
    initialStatus === 'Open' ? await matchFreelancersForProject(project, 5) : [];

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'project_created',
    entityType: 'Project',
    entityId: project._id,
    details: project.title,
  });

  res.status(201).json({
    success: true,
    message:
      initialStatus === 'Draft' ? 'Project saved as draft.' : 'Project published successfully.',
    project,
    suggestedFreelancers,
  });
});

const getProjects = asyncHandler(async (req, res) => {
  const {
    q = '',
    category = '',
    subdomain = '',
    location = '',
    workArrangement = '',
    skills = '',
    minBudget = '',
    maxBudget = '',
    experienceLevel = '',
    paymentModel = '',
    status = '',
    sort = 'newest',
    mine = '',
    assignedToMe = '',
    page = 1,
    limit = 9,
  } = req.query;

  const filter = {};

  if (mine === 'true' && req.user) {
    filter.clientId = req.user._id;
  } else if (assignedToMe === 'true' && req.user) {
    filter.assignedFreelancerId = req.user._id;
  } else {
    // Public browsing hides private drafts and invite-only listings
    filter.visibility = 'public';
    if (!status || status === 'All') {
      filter.status = { $ne: 'Draft' };
    }
  }

  if (q && String(q).trim()) {
    const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { title: regex },
      { description: regex },
      { requiredSkills: regex },
      { category: regex },
    ];
  }

  if (category && category !== 'All') {
    const normalizedCat = normalizeCategoryName(category);
    filter.category = new RegExp(
      `^${normalizedCat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
  }

  if (subdomain && subdomain !== 'All') {
    filter.subdomain = new RegExp(
      `^${String(subdomain).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
  }

  if (location && location !== 'All') {
    filter.location = new RegExp(
      String(location).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
  }

  if (workArrangement && workArrangement !== 'All') {
    filter.workArrangement = workArrangement;
  }

  if (status && status !== 'All') {
    filter.status = status;
  }

  if (experienceLevel && experienceLevel !== 'All') {
    filter.experienceLevel = experienceLevel;
  }

  if (paymentModel && paymentModel !== 'All') {
    filter.paymentModel = paymentModel;
  }

  if (skills && String(skills).trim()) {
    const skillTerms = String(skills)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (skillTerms.length) {
      filter.requiredSkills = {
        $in: skillTerms.map(
          (term) => new RegExp(`^${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
        ),
      };
    }
  }

  if (minBudget !== '' || maxBudget !== '') {
    filter.budget = {};
    if (minBudget !== '' && !Number.isNaN(Number(minBudget))) {
      filter.budget.$gte = Number(minBudget);
    }
    if (maxBudget !== '' && !Number.isNaN(Number(maxBudget))) {
      filter.budget.$lte = Number(maxBudget);
    }
  }

  let sortOption = { createdAt: -1 };
  if (sort === 'budget_high') sortOption = { budget: -1, createdAt: -1 };
  else if (sort === 'budget_low') sortOption = { budget: 1, createdAt: -1 };
  else if (sort === 'deadline') sortOption = { deadline: 1, createdAt: -1 };

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 9));
  const skip = (pageNum - 1) * limitNum;

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .populate('clientId', 'name companyName title location profileImage isVerified')
      .populate('assignedFreelancerId', 'name title profileImage skills isVerified')
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Project.countDocuments(filter),
  ]);

  const projectIds = projects.map((p) => p._id);
  const proposalCounts = projectIds.length
    ? await Proposal.aggregate([
        { $match: { projectId: { $in: projectIds }, status: { $ne: 'withdrawn' } } },
        { $group: { _id: '$projectId', count: { $sum: 1 } } },
      ])
    : [];

  const countMap = new Map(proposalCounts.map((c) => [c._id.toString(), c.count]));
  const reviewDocs = projectIds.length
    ? await Review.find({ projectId: { $in: projectIds } }).select('projectId rating').lean()
    : [];
  const reviewMap = new Map(reviewDocs.map((r) => [r.projectId.toString(), r]));

  const enriched = projects.map((p) => ({
    ...p,
    proposalCount: countMap.get(p._id.toString()) || 0,
    review: reviewMap.get(p._id.toString()) || null,
  }));

  res.status(200).json({
    success: true,
    projects: enriched,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id)
    .populate('clientId', 'name email companyName title location bio profileImage isVerified')
    .populate('assignedFreelancerId', 'name email title profileImage skills location isVerified')
    .lean();

  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  const isOwner =
    req.user && project.clientId && project.clientId._id.toString() === req.user._id.toString();
  if (project.status === 'Draft' && !isOwner) {
    throw new AppError('This project draft is private.', 403);
  }

  const [proposalCount, existingReview] = await Promise.all([
    Proposal.countDocuments({ projectId: project._id, status: { $ne: 'withdrawn' } }),
    Review.findOne({ projectId: project._id }).lean(),
  ]);

  let myProposal = null;
  if (req.user && req.user.role === 'freelancer') {
    myProposal = await Proposal.findOne({
      projectId: project._id,
      freelancerId: req.user._id,
    }).lean();
  }

  let suggestedFreelancers = [];
  if (isOwner && project.status === 'Open') {
    suggestedFreelancers = await matchFreelancersForProject(project, 6);
  }

  res.status(200).json({
    success: true,
    project: {
      ...project,
      proposalCount,
      hasReview: Boolean(existingReview),
      review: existingReview || null,
    },
    myProposal,
    suggestedFreelancers,
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  const isOwner = project.clientId.toString() === req.user._id.toString();
  const isAssignedFreelancer =
    project.assignedFreelancerId &&
    project.assignedFreelancerId.toString() === req.user._id.toString();

  if (!isOwner && !isAssignedFreelancer) {
    throw new AppError('You do not have permission to update this project.', 403);
  }

  if (isAssignedFreelancer && !isOwner) {
    const allowedFreelancerStatuses = [
      'Assigned',
      'Contract Confirmed',
      'In Progress',
      'Milestone Submitted',
      'Submitted for Review',
    ];
    if (req.body.status) {
      if (!allowedFreelancerStatuses.includes(req.body.status)) {
        throw new AppError(
          'Freelancers can only update status to In Progress, Milestone Submitted, or Submitted for Review.',
          403
        );
      }
      if (['Completed', 'Cancelled', 'Open', 'Draft', 'Disputed'].includes(project.status)) {
        throw new AppError('Cannot update progress on a closed, disputed, or unassigned project.', 400);
      }
      project.status = req.body.status;
      if (req.body.status === 'Submitted for Review') {
        project.progressPercent = 100;
      }
      project.auditTrail.push({
        action: `status_${req.body.status.toLowerCase().replace(/\s+/g, '_')}`,
        actorId: req.user._id,
        actorRole: req.user.role,
        note: req.body.progressNote || `Status updated to ${req.body.status}`,
      });
    }
    if (req.body.progressPercent !== undefined) {
      const pct = Number(req.body.progressPercent);
      if (Number.isNaN(pct) || pct < 0 || pct > 100) {
        throw new AppError('Progress percentage must be a number between 0 and 100.', 400);
      }
      project.progressPercent = pct;
    }
    if (req.body.progressNote !== undefined) {
      project.progressNote = String(req.body.progressNote).trim();
    }

    await project.save();

    const isSubmittedForReview = project.status === 'Submitted for Review';
    await createNotification({
      recipientId: project.clientId,
      title: isSubmittedForReview ? 'Project Submitted for Review' : 'Project Progress Updated',
      message: isSubmittedForReview
        ? `${req.user.name} submitted "${project.title}" for your final review.`
        : `${req.user.name} updated "${project.title}" status to ${project.status} (${project.progressPercent}%).`,
      type: isSubmittedForReview ? 'project_submitted' : 'project_updated',
      relatedProjectId: project._id,
    });
  } else {
    // Owner client updates
    const editableFields = [
      'title',
      'description',
      'subdomain',
      'location',
      'workArrangement',
      'budget',
      'paymentModel',
      'experienceLevel',
      'duration',
      'deadline',
      'visibility',
    ];
    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        project[field] = field === 'budget' ? Number(req.body[field]) : req.body[field];
      }
    }
    if (req.body.category !== undefined) {
      project.category = normalizeCategoryName(req.body.category);
    }
    if (req.body.attachments !== undefined) {
      project.attachments = sanitizeAttachments(req.body.attachments);
    }
    if (req.body.milestones !== undefined && ['Draft', 'Open'].includes(project.status)) {
      project.milestones = sanitizeMilestones(req.body.milestones);
    }
    if (req.body.requiredSkills !== undefined) {
      const normalized = normalizeSkillsList(req.body.requiredSkills);
      if (!normalized.length) {
        throw new AppError('At least one required skill is required.', 400);
      }
      project.requiredSkills = normalized;
    }

    if (req.body.status && req.body.status !== project.status) {
      const nextStatus = req.body.status;
      if (['Completed', 'Cancelled'].includes(project.status)) {
        throw new AppError(
          `Cannot change status once a project is ${project.status}.`,
          400
        );
      }
      if (project.status === 'Disputed') {
        throw new AppError(
          'Disputed projects must be resolved by an administrator.',
          400
        );
      }

      const VALID_CLIENT_TRANSITIONS = {
        Draft: ['Open', 'Cancelled'],
        Open: ['Draft', 'Cancelled', 'Expired'],
        Assigned: ['Contract Confirmed', 'In Progress', 'Completed', 'Cancelled'],
        'Contract Confirmed': ['In Progress', 'Completed', 'Cancelled'],
        'In Progress': ['Revision Requested', 'Completed', 'Cancelled'],
        'Milestone Submitted': ['In Progress', 'Revision Requested', 'Completed', 'Cancelled'],
        'Submitted for Review': ['Revision Requested', 'Completed', 'Cancelled'],
        'Revision Requested': ['In Progress', 'Completed', 'Cancelled'],
        Expired: ['Open', 'Cancelled'],
      };

      const allowedNext = VALID_CLIENT_TRANSITIONS[project.status] || [];
      if (!allowedNext.includes(nextStatus)) {
        throw new AppError(
          `Invalid project status transition from ${project.status} to ${nextStatus}.`,
          400
        );
      }

      if (nextStatus === 'Completed') {
        if (!project.assignedFreelancerId) {
          throw new AppError('Cannot mark an unassigned project as Completed.', 400);
        }
        project.status = 'Completed';
        project.progressPercent = 100;
      } else if (nextStatus === 'Revision Requested') {
        if (!project.assignedFreelancerId) {
          throw new AppError('Cannot request revisions on an unassigned project.', 400);
        }
        project.status = 'Revision Requested';
        if (req.body.progressNote) {
          project.progressNote = String(req.body.progressNote).trim();
        }
      } else {
        project.status = nextStatus;
      }
      project.auditTrail.push({
        action: `status_${project.status.toLowerCase().replace(/\s+/g, '_')}`,
        actorId: req.user._id,
        actorRole: req.user.role,
        note: req.body.progressNote || `Client updated status to ${project.status}`,
      });
    }

    await project.save();

    if (project.assignedFreelancerId) {
      const isCompleted = project.status === 'Completed';
      const isRevision = project.status === 'Revision Requested';
      await createNotification({
        recipientId: project.assignedFreelancerId,
        title: isCompleted
          ? 'Project Completed'
          : isRevision
          ? 'Revision Requested'
          : 'Project Status Updated',
        message: isCompleted
          ? `Client marked "${project.title}" as Completed.`
          : isRevision
          ? `Client requested a revision on "${project.title}".`
          : `Client updated "${project.title}" to ${project.status}.`,
        type: isCompleted
          ? 'project_completed'
          : isRevision
          ? 'revision_requested'
          : 'project_updated',
        relatedProjectId: project._id,
      });
    }
  }

  await project.populate('clientId', 'name companyName title location profileImage isVerified');
  await project.populate('assignedFreelancerId', 'name title profileImage skills isVerified');

  res.status(200).json({
    success: true,
    message: 'Project updated successfully.',
    project,
  });
});

const confirmContract = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) throw new AppError('Project not found.', 404);
  if (project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can confirm contract terms.', 403);
  }
  if (!project.assignedFreelancerId) {
    throw new AppError('Select and assign a freelancer before confirming contract terms.', 400);
  }
  if (!['Assigned', 'Contract Confirmed'].includes(project.status)) {
    throw new AppError(`Cannot confirm contract when project status is ${project.status}.`, 400);
  }

  project.status = 'Contract Confirmed';
  project.contractConfirmedAt = new Date();
  if (Array.isArray(req.body.milestones) && req.body.milestones.length) {
    project.milestones = sanitizeMilestones(req.body.milestones);
  }
  project.auditTrail.push({
    action: 'contract_confirmed',
    actorId: req.user._id,
    actorRole: req.user.role,
    note: 'Project scope, terms, and milestones confirmed.',
  });
  await project.save();

  await createNotification({
    recipientId: project.assignedFreelancerId,
    title: 'Contract & Milestones Confirmed',
    message: `Client confirmed the contract for "${project.title}". You can begin milestone work now.`,
    type: 'project_updated',
    relatedProjectId: project._id,
  });

  res.status(200).json({
    success: true,
    message: 'Contract confirmed successfully.',
    project,
  });
});

const submitMilestone = asyncHandler(async (req, res) => {
  const { id, milestoneId } = req.params;
  const { deliverableNote = '', deliverableUrl = '' } = req.body;

  const project = await Project.findById(id);
  if (!project) throw new AppError('Project not found.', 404);
  if (
    !project.assignedFreelancerId ||
    project.assignedFreelancerId.toString() !== req.user._id.toString()
  ) {
    throw new AppError('Only the assigned freelancer can submit milestones.', 403);
  }
  if (
    !['Assigned', 'Contract Confirmed', 'In Progress', 'Milestone Submitted', 'Revision Requested'].includes(
      project.status
    )
  ) {
    throw new AppError(`Cannot submit milestones when project status is ${project.status}.`, 400);
  }

  const milestone = project.milestones.id(milestoneId);
  if (!milestone) throw new AppError('Milestone not found.', 404);

  milestone.status = 'submitted';
  milestone.deliverableNote = String(deliverableNote).trim();
  milestone.deliverableUrl = String(deliverableUrl).trim();
  milestone.submittedAt = new Date();

  project.status = 'Milestone Submitted';
  project.auditTrail.push({
    action: 'milestone_submitted',
    actorId: req.user._id,
    actorRole: req.user.role,
    note: `Submitted milestone "${milestone.title}"`,
  });

  await project.save();

  await createNotification({
    recipientId: project.clientId,
    title: 'Milestone Deliverable Submitted',
    message: `${req.user.name} submitted "${milestone.title}" for "${project.title}".`,
    type: 'milestone_updated',
    relatedProjectId: project._id,
  });

  res.status(200).json({
    success: true,
    message: 'Milestone deliverable submitted for client review.',
    project,
  });
});

const reviewMilestone = asyncHandler(async (req, res) => {
  const { id, milestoneId } = req.params;
  const { decision, feedback = '' } = req.body;

  if (!['approved', 'revision_requested'].includes(decision)) {
    throw new AppError('Decision must be approved or revision_requested.', 400);
  }

  const project = await Project.findById(id);
  if (!project) throw new AppError('Project not found.', 404);
  if (project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can review milestones.', 403);
  }

  const milestone = project.milestones.id(milestoneId);
  if (!milestone) throw new AppError('Milestone not found.', 404);

  milestone.status = decision;
  milestone.revisionFeedback = String(feedback).trim();
  milestone.reviewedAt = new Date();

  const totalMilestones = project.milestones.length;
  const approvedCount = project.milestones.filter((m) => m.status === 'approved').length;
  if (totalMilestones > 0) {
    project.progressPercent = Math.round((approvedCount / totalMilestones) * 100);
  }

  if (decision === 'revision_requested') {
    project.status = 'Revision Requested';
  } else if (totalMilestones > 0 && approvedCount === totalMilestones) {
    project.status = 'Submitted for Review';
  } else {
    project.status = 'In Progress';
  }

  project.auditTrail.push({
    action: `milestone_${decision}`,
    actorId: req.user._id,
    actorRole: req.user.role,
    note: `${milestone.title}: ${decision}${feedback ? ` (${feedback})` : ''}`,
  });

  await project.save();

  await createNotification({
    recipientId: project.assignedFreelancerId,
    title: decision === 'approved' ? 'Milestone Approved' : 'Revision Requested on Milestone',
    message:
      decision === 'approved'
        ? `Client approved milestone "${milestone.title}" on "${project.title}".`
        : `Client requested a revision on "${milestone.title}" (${feedback || 'see feedback'}).`,
    type: decision === 'approved' ? 'milestone_updated' : 'revision_requested',
    relatedProjectId: project._id,
  });

  res.status(200).json({
    success: true,
    message: decision === 'approved' ? 'Milestone approved!' : 'Revision feedback sent to freelancer.',
    project,
  });
});

const openDispute = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  if (!reason || String(reason).trim().length < 10) {
    throw new AppError('Please describe the dispute reason (minimum 10 characters).', 400);
  }

  const project = await Project.findById(req.params.id);
  if (!project) throw new AppError('Project not found.', 404);

  const isOwner = project.clientId.toString() === req.user._id.toString();
  const isAssigned =
    project.assignedFreelancerId &&
    project.assignedFreelancerId.toString() === req.user._id.toString();

  if (!isOwner && !isAssigned) {
    throw new AppError('Only project participants can open a dispute.', 403);
  }

  project.status = 'Disputed';
  project.dispute = {
    reason: String(reason).trim(),
    status: 'open',
    openedBy: req.user._id,
    openedAt: new Date(),
  };
  project.auditTrail.push({
    action: 'dispute_opened',
    actorId: req.user._id,
    actorRole: req.user.role,
    note: String(reason).trim(),
  });
  await project.save();

  const recipientId = isOwner ? project.assignedFreelancerId : project.clientId;
  if (recipientId) {
    await createNotification({
      recipientId,
      title: 'Project Dispute Opened',
      message: `${req.user.name} opened a dispute on "${project.title}". An administrator can review it.`,
      type: 'dispute_opened',
      relatedProjectId: project._id,
    });
  }

  res.status(200).json({
    success: true,
    message: 'Dispute opened and recorded for review.',
    project,
  });
});

const inviteFreelancer = asyncHandler(async (req, res) => {
  const { freelancerId, note = '' } = req.body;
  const project = await Project.findById(req.params.id);
  if (!project) throw new AppError('Project not found.', 404);
  if (project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can send invitations.', 403);
  }
  const freelancer = await User.findOne({ _id: freelancerId, role: 'freelancer' });
  if (!freelancer) throw new AppError('Freelancer not found.', 404);

  await createNotification({
    recipientId: freelancer._id,
    title: 'Project Invitation Received',
    message: `${req.user.name} invited you to submit a proposal for "${project.title}".${
      note ? ` Note: ${note}` : ''
    }`,
    type: 'project_invitation',
    relatedProjectId: project._id,
  });

  res.status(200).json({
    success: true,
    message: `Invitation sent to ${freelancer.name}.`,
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can delete this project.', 403);
  }

  if (
    [
      'Assigned',
      'Contract Confirmed',
      'In Progress',
      'Milestone Submitted',
      'Submitted for Review',
      'Revision Requested',
      'Completed',
      'Disputed',
    ].includes(project.status)
  ) {
    throw new AppError(
      'Cannot delete an active, disputed, or completed project. Cancel it instead if work has not finished.',
      400
    );
  }

  await Proposal.deleteMany({ projectId: project._id });
  await project.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Project deleted successfully.',
  });
});

const getProjectMatches = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id).lean();
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can view freelancer match rankings.', 403);
  }

  const matches = await matchFreelancersForProject(project, 8);

  res.status(200).json({
    success: true,
    matches,
  });
});

const uploadProjectAttachmentHandler = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select a file to upload as project attachment.', 400);
  }
  res.status(200).json({
    success: true,
    message: 'Project attachment uploaded successfully.',
    file: {
      name: req.file.originalname,
      url: `/uploads/documents/${req.file.filename}`,
      size: req.file.size,
    },
  });
});

module.exports = {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  confirmContract,
  submitMilestone,
  reviewMilestone,
  openDispute,
  inviteFreelancer,
  deleteProject,
  getProjectMatches,
  uploadProjectAttachmentHandler,
};
