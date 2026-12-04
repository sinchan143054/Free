const express = require('express');
const {
  getPaymentSummary,
  createPaymentIntent,
  verifyRazorpayPayment,
  requestRefund,
  releasePayout,
  paymentWebhook,
} = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/webhook', paymentWebhook);
router.get('/summary', protect, getPaymentSummary);
router.post('/intent', protect, authorize('client'), createPaymentIntent);
router.post('/razorpay/verify', protect, authorize('client'), verifyRazorpayPayment);
router.post('/:id/refund-request', protect, authorize('client'), requestRefund);
router.post('/:id/release', protect, authorize('client', 'admin'), releasePayout);

module.exports = router;
