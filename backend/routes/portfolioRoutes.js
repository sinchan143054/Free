const express = require('express');
const {
  getFreelancerPortfolios,
  createPortfolioItem,
  updatePortfolioItem,
  deletePortfolioItem,
} = require('../controllers/portfolioController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/freelancer/:freelancerId', getFreelancerPortfolios);
router.post('/', protect, authorize('freelancer'), createPortfolioItem);
router.put('/:id', protect, authorize('freelancer'), updatePortfolioItem);
router.delete('/:id', protect, authorize('freelancer'), deletePortfolioItem);

module.exports = router;
