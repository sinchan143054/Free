const express = require('express');
const {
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
} = require('../controllers/projectController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { uploadSupportingDoc } = require('../middleware/upload');

const router = express.Router();

router.get('/', optionalAuth, getProjects);
router.post('/upload-attachment', protect, authorize('client'), uploadSupportingDoc.single('file'), uploadProjectAttachmentHandler);
router.post('/', protect, authorize('client'), createProject);
router.get('/:id/matches', protect, authorize('client'), getProjectMatches);
router.get('/:id', optionalAuth, getProjectById);
router.put('/:id', protect, updateProject);
router.post('/:id/confirm-contract', protect, authorize('client'), confirmContract);
router.post('/:id/milestones/:milestoneId/submit', protect, authorize('freelancer'), submitMilestone);
router.post('/:id/milestones/:milestoneId/review', protect, authorize('client'), reviewMilestone);
router.post('/:id/dispute', protect, openDispute);
router.post('/:id/invite', protect, authorize('client'), inviteFreelancer);
router.delete('/:id', protect, authorize('client'), deleteProject);

module.exports = router;
