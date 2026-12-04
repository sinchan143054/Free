const express = require('express');
const {
  getAdminOverview,
  listUsers,
  updateUserStatus,
  createCategory,
  updateCategory,
  deleteCategory,
  listServicesForModeration,
  moderateService,
  listDisputes,
  resolveDispute,
  createReport,
  listReports,
  updateReportStatus,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Any authenticated user can file a safety report
router.post('/reports', protect, createReport);

// Admin-only routes
router.use(protect, authorize('admin'));
router.get('/overview', getAdminOverview);
router.get('/users', listUsers);
router.put('/users/:id', updateUserStatus);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);
router.get('/services', listServicesForModeration);
router.put('/services/:id/moderate', moderateService);
router.get('/disputes', listDisputes);
router.put('/disputes/:id/resolve', resolveDispute);
router.get('/reports', listReports);
router.put('/reports/:id', updateReportStatus);

module.exports = router;
