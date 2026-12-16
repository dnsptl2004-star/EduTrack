const express = require('express');
const controller = require('../controllers/reports.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize('admin', 'teacher'));

router.get('/attendance', controller.attendance);
router.get('/defaulters', controller.defaulters);
router.get('/results', controller.results);

module.exports = router;
