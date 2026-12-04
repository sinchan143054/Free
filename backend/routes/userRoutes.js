const express = require('express');
const {
  getFreelancers,
  getUserProfileById,
  updateProfile,
  uploadResumeHandler,
  uploadAvatarHandler,
  uploadDocumentHandler,
  toggleSavedProject,
  getSavedProjects,
} = require('../controllers/userController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { uploadResume, uploadAvatar, uploadSupportingDoc } = require('../middleware/upload');

const router = express.Router();

router.get('/freelancers', getFreelancers);
router.get('/saved-projects', protect, getSavedProjects);
router.post('/saved-projects/:projectId', protect, toggleSavedProject);
router.post('/upload-resume', protect, authorize('freelancer'), uploadResume.single('resume'), uploadResumeHandler);
router.post('/upload-avatar', protect, uploadAvatar.single('avatar'), uploadAvatarHandler);
router.post('/upload-document', protect, uploadSupportingDoc.single('file'), uploadDocumentHandler);
router.put('/profile', protect, updateProfile);
router.get('/:id', optionalAuth, getUserProfileById);

module.exports = router;
