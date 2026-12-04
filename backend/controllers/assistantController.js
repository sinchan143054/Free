const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const {
  chatWithMarketplaceAssistant,
  generateProjectDraft,
  improveProposalDraft,
} = require('../services/assistantService');

const chat = asyncHandler(async (req, res) => {
  const { message, history = [], pageContext = '' } = req.body;
  if (!message || !String(message).trim()) {
    throw new AppError('Please enter a message for the Marketplace Assistant.', 400);
  }

  const result = await chatWithMarketplaceAssistant({
    message: String(message).trim(),
    history,
    userRole: req.user ? req.user.role : 'guest',
    userName: req.user ? req.user.name : '',
    pageContext: String(pageContext || '').slice(0, 120),
  });

  res.status(200).json({
    success: true,
    reply: result.reply,
    provider: result.provider,
  });
});

const generateProject = asyncHandler(async (req, res) => {
  const {
    title,
    category = 'Web Development',
    requiredSkills = [],
    budget = null,
    duration = '',
    briefNotes = '',
  } = req.body;

  if (!title || !String(title).trim()) {
    throw new AppError('Please enter a project title first to generate a project brief.', 400);
  }

  const draft = await generateProjectDraft({
    title: String(title).trim(),
    category,
    requiredSkills,
    budget,
    duration,
    briefNotes: String(briefNotes).trim(),
  });

  res.status(200).json({
    success: true,
    ...draft,
  });
});

const improveProposal = asyncHandler(async (req, res) => {
  const {
    projectTitle,
    projectDescription = '',
    requiredSkills = [],
    proposedBudget = null,
    estimatedDuration = '',
    roughDraft = '',
    templateStyle = 'structured',
  } = req.body;

  if (!projectTitle) {
    throw new AppError('Project title is required to draft a proposal.', 400);
  }

  const result = await improveProposalDraft({
    projectTitle,
    projectDescription,
    requiredSkills,
    proposedBudget,
    estimatedDuration,
    freelancerName: req.user ? req.user.name : 'Freelancer',
    freelancerTitle: req.user ? req.user.title : '',
    freelancerExperience: req.user ? req.user.experience : '',
    freelancerSkills: req.user ? req.user.skills || [] : [],
    roughDraft,
    templateStyle,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

module.exports = {
  chat,
  generateProject,
  improveProposal,
};
