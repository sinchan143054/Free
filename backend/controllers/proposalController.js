const Proposal = require('../models/Proposal');
const Project = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notificationService');
const { getFreelancerStatsMap } = require('../services/matchingService');

function sanitizeProposedMilestones(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((m) => m && m.title && Number(m.amount) >= 1)
    .map((m) => ({
      title: String(m.title).trim(),
      description: String(m.description || '').trim(),
      amount: Number(m.amount),
      duration: String(m.duration || '').trim(),
    }));
}

const createProposal = asyncHandler(async (req, res) => {
  const {
    projectId,
    coverLetter,
    proposedBudget,
    estimatedDuration,
    proposedMilestones,
    resumeUrl = '',
    resumeName = '',
    supportingDocs = [],
  } = req.body;

  if (!projectId || !coverLetter || !proposedBudget || !estimatedDuration) {
    throw new AppError(
      'Project ID, cover letter, proposed budget, and estimated duration are required.',
      400
    );
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (project.status !== 'Open') {
    throw new AppError('Proposals can only be submitted to Open projects.', 400);
  }

  const existingProposal = await Proposal.findOne({
    projectId: project._id,
    freelancerId: req.user._id,
  });

  if (existingProposal) {
    throw new AppError('You have already submitted a proposal for this project.', 409);
  }

  const sanitizedDocs = Array.isArray(supportingDocs)
    ? supportingDocs
        .filter((d) => d && d.name && d.url)
        .map((d) => ({
          name: String(d.name).trim(),
          url: String(d.url).trim(),
          size: Number(d.size) || 0,
        }))
    : [];

  const proposal = await Proposal.create({
    projectId: project._id,
    freelancerId: req.user._id,
    coverLetter,
    proposedBudget: Number(proposedBudget),
    estimatedDuration,
    proposedMilestones: sanitizeProposedMilestones(proposedMilestones),
    resumeUrl: String(resumeUrl || req.user.resume?.url || '').trim(),
    resumeName: String(resumeName || req.user.resume?.originalName || '').trim(),
    supportingDocs: sanitizedDocs,
    status: 'pending',
  });

  await proposal.populate('projectId', 'title budget status category');

  await createNotification({
    recipientId: project.clientId,
    title: 'New Proposal Received',
    message: `${req.user.name} submitted a ₹${Number(proposedBudget).toLocaleString('en-IN')} proposal for "${project.title}".`,
    type: 'proposal_received',
    relatedProjectId: project._id,
    link: `/proposals?projectId=${project._id}`,
  });

  res.status(201).json({
    success: true,
    message: 'Proposal submitted successfully.',
    proposal,
  });
});

const getSentProposals = asyncHandler(async (req, res) => {
  const { status = '' } = req.query;
  const filter = { freelancerId: req.user._id };
  if (status && status !== 'All') {
    filter.status = status;
  }

  const proposals = await Proposal.find(filter)
    .populate({
      path: 'projectId',
      select: 'title category budget duration deadline status clientId assignedFreelancerId',
      populate: { path: 'clientId', select: 'name companyName profileImage location' },
    })
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    proposals,
  });
});

const getReceivedProposals = asyncHandler(async (req, res) => {
  const { projectId = '', status = '', shortlisted = '' } = req.query;

  const clientProjects = await Project.find({ clientId: req.user._id }).select('_id title').lean();
  const clientProjectIds = clientProjects.map((p) => p._id);

  if (!clientProjectIds.length) {
    return res.status(200).json({ success: true, proposals: [] });
  }

  const filter = {
    projectId: projectId ? projectId : { $in: clientProjectIds },
    status: status && status !== 'All' ? status : { $ne: 'withdrawn' },
  };
  if (shortlisted === 'true') {
    filter.isShortlisted = true;
  }

  if (projectId && !clientProjectIds.some((id) => id.toString() === String(projectId))) {
    throw new AppError('You do not own the requested project.', 403);
  }

  const proposals = await Proposal.find(filter)
    .populate('projectId', 'title category budget duration status assignedFreelancerId')
    .populate(
      'freelancerId',
      'name email title profileImage skills experience experienceLevel hourlyRate availability location isVerified resume education certifications'
    )
    .sort({ isShortlisted: -1, createdAt: -1 })
    .lean();

  const freelancerIds = proposals.map((p) => p.freelancerId?._id).filter(Boolean);
  const statsMap = await getFreelancerStatsMap(freelancerIds);

  const enriched = proposals.map((p) => {
    const fId = p.freelancerId?._id?.toString();
    const stats = (fId && statsMap.get(fId)) || {
      averageRating: 0,
      totalReviews: 0,
      completedProjects: 0,
    };
    return {
      ...p,
      freelancerStats: stats,
    };
  });

  res.status(200).json({
    success: true,
    proposals: enriched,
  });
});

const updateProposal = asyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) {
    throw new AppError('Proposal not found.', 404);
  }

  if (proposal.freelancerId.toString() !== req.user._id.toString()) {
    throw new AppError('You can only edit your own proposals.', 403);
  }

  if (proposal.status !== 'pending') {
    throw new AppError('Only pending proposals can be edited.', 400);
  }

  const project = await Project.findById(proposal.projectId);
  if (!project || project.status !== 'Open') {
    throw new AppError('This project is no longer open for proposal edits.', 400);
  }

  if (req.body.coverLetter !== undefined) proposal.coverLetter = req.body.coverLetter;
  if (req.body.proposedBudget !== undefined) {
    proposal.proposedBudget = Number(req.body.proposedBudget);
  }
  if (req.body.estimatedDuration !== undefined) {
    proposal.estimatedDuration = req.body.estimatedDuration;
  }
  if (req.body.proposedMilestones !== undefined) {
    proposal.proposedMilestones = sanitizeProposedMilestones(req.body.proposedMilestones);
  }

  await proposal.save();

  res.status(200).json({
    success: true,
    message: 'Proposal updated successfully.',
    proposal,
  });
});

const toggleShortlist = asyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) throw new AppError('Proposal not found.', 404);

  const project = await Project.findById(proposal.projectId);
  if (!project || project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can shortlist proposals.', 403);
  }

  proposal.isShortlisted = !proposal.isShortlisted;
  await proposal.save();

  res.status(200).json({
    success: true,
    isShortlisted: proposal.isShortlisted,
    message: proposal.isShortlisted ? 'Proposal shortlisted.' : 'Removed from shortlist.',
    proposal,
  });
});

const updateProposalStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['accepted', 'rejected'].includes(status)) {
    throw new AppError('Status must be either accepted or rejected.', 400);
  }

  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) {
    throw new AppError('Proposal not found.', 404);
  }

  const project = await Project.findById(proposal.projectId);
  if (!project) {
    throw new AppError('Associated project not found.', 404);
  }

  if (project.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the project owner can accept or reject proposals.', 403);
  }

  if (proposal.status !== 'pending') {
    throw new AppError(`This proposal has already been ${proposal.status}.`, 400);
  }

  if (status === 'accepted') {
    if (project.status !== 'Open' || project.assignedFreelancerId) {
      throw new AppError(
        'This project has already been assigned to a freelancer or is no longer open.',
        409
      );
    }

    const updateSet = {
      status: 'Assigned',
      assignedFreelancerId: proposal.freelancerId,
      selectedProposalId: proposal._id,
      progressPercent: 10,
    };

    if (
      (!project.milestones || project.milestones.length === 0) &&
      proposal.proposedMilestones?.length
    ) {
      updateSet.milestones = proposal.proposedMilestones.map((m) => ({
        title: m.title,
        description: m.description,
        amount: m.amount,
        status: 'pending',
      }));
    }

    const updatedProject = await Project.findOneAndUpdate(
      { _id: project._id, status: 'Open', assignedFreelancerId: null },
      {
        $set: updateSet,
        $push: {
          auditTrail: {
            action: 'freelancer_hired',
            actorId: req.user._id,
            actorRole: req.user.role,
            note: `Accepted proposal ${proposal._id} ($${proposal.proposedBudget})`,
          },
        },
      },
      { new: true }
    );

    if (!updatedProject) {
      throw new AppError('Project assignment conflict: project is no longer Open.', 409);
    }

    proposal.status = 'accepted';
    await proposal.save();

    const competingProposals = await Proposal.find({
      projectId: project._id,
      _id: { $ne: proposal._id },
      status: 'pending',
    }).lean();

    if (competingProposals.length) {
      await Proposal.updateMany(
        { projectId: project._id, _id: { $ne: proposal._id }, status: 'pending' },
        { $set: { status: 'rejected' } }
      );
      await Promise.all(
        competingProposals.map((cp) =>
          createNotification({
            recipientId: cp.freelancerId,
            title: 'Proposal Closed',
            message: `Another freelancer was selected for "${project.title}".`,
            type: 'proposal_rejected',
            relatedProjectId: project._id,
          })
        )
      );
    }

    await Promise.all([
      createNotification({
        recipientId: proposal.freelancerId,
        title: 'Proposal Accepted & Freelancer Hired',
        message: `Your proposal for "${project.title}" was accepted. The project is now assigned to you!`,
        type: 'proposal_accepted',
        relatedProjectId: project._id,
      }),
      createNotification({
        recipientId: req.user._id,
        title: 'Freelancer Hired',
        message: `You hired a freelancer for "${project.title}". Track progress under My Projects.`,
        type: 'freelancer_hired',
        relatedProjectId: project._id,
        link: '/my-projects',
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Proposal accepted and freelancer hired!',
      proposal,
      project: updatedProject,
    });
  }

  proposal.status = 'rejected';
  await proposal.save();

  await createNotification({
    recipientId: proposal.freelancerId,
    title: 'Proposal Update',
    message: `Your proposal for "${project.title}" was not selected.`,
    type: 'proposal_rejected',
    relatedProjectId: project._id,
  });

  res.status(200).json({
    success: true,
    message: 'Proposal rejected.',
    proposal,
  });
});

const withdrawProposal = asyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) {
    throw new AppError('Proposal not found.', 404);
  }

  if (proposal.freelancerId.toString() !== req.user._id.toString()) {
    throw new AppError('You can only withdraw your own proposals.', 403);
  }

  if (proposal.status !== 'pending') {
    throw new AppError('Only pending proposals can be withdrawn.', 400);
  }

  proposal.status = 'withdrawn';
  await proposal.save();

  res.status(200).json({
    success: true,
    message: 'Proposal withdrawn successfully.',
    proposal,
  });
});

module.exports = {
  createProposal,
  getSentProposals,
  getReceivedProposals,
  updateProposal,
  toggleShortlist,
  updateProposalStatus,
  withdrawProposal,
};
