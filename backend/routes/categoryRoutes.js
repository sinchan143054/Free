const express = require('express');
const { getCategories, getCategoryBySlug } = require('../controllers/categoryController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', getCategories);
router.get('/:slug', protect, getCategoryBySlug);

module.exports = router;
