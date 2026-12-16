const express = require('express');
const controller = require('../controllers/dashboard.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/admin', authorize('admin'), controller.admin);
router.get('/teacher', authorize('teacher'), controller.teacher);
router.get('/student', authorize('student'), controller.student);
router.get('/parent', authorize('parent'), controller.parent);

module.exports = router;
