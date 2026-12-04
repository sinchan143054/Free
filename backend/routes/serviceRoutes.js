const express = require('express');
const {
  createService,
  getServices,
  getMyServices,
  getServiceById,
  updateService,
  deleteService,
} = require('../controllers/serviceController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', getServices);
router.get('/mine', protect, authorize('freelancer'), getMyServices);
router.get('/:id', optionalAuth, getServiceById);
router.post('/', protect, authorize('freelancer'), createService);
router.put('/:id', protect, authorize('freelancer'), updateService);
router.delete('/:id', protect, authorize('freelancer'), deleteService);

module.exports = router;
