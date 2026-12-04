const express = require('express');
const {
  createProposal,
  getSentProposals,
  getReceivedProposals,
  updateProposal,
  toggleShortlist,
  updateProposalStatus,
  withdrawProposal,
} = require('../controllers/proposalController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', protect, authorize('freelancer'), createProposal);
router.get('/sent', protect, authorize('freelancer'), getSentProposals);
router.get('/received', protect, authorize('client'), getReceivedProposals);
router.put('/:id/shortlist', protect, authorize('client'), toggleShortlist);
router.put('/:id/status', protect, authorize('client'), updateProposalStatus);
router.put('/:id', protect, authorize('freelancer'), updateProposal);
router.delete('/:id', protect, authorize('freelancer'), withdrawProposal);

module.exports = router;
