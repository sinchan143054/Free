const express = require('express');
const {
  chat,
  generateProject,
  improveProposal,
} = require('../controllers/assistantController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/chat', optionalAuth, chat);
router.post('/generate-project', protect, authorize('client'), generateProject);
router.post('/improve-proposal', protect, authorize('freelancer'), improveProposal);

module.exports = router;
