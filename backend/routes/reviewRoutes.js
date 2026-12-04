const express = require('express');
const {
  createReview,
  getFreelancerReviews,
  getHighlightReviews,
} = require('../controllers/reviewController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/highlights', getHighlightReviews);
router.post('/', protect, authorize('client'), createReview);
router.get('/:freelancerId', getFreelancerReviews);

module.exports = router;
