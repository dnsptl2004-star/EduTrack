const express = require('express');
const controller = require('../controllers/attendance.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { bulkAttendanceSchema } = require('../validators/attendance.validator');

const router = express.Router();
router.use(authenticate);

router.get('/sheet', authorize('admin', 'teacher'), controller.getSheet);
router.post('/bulk', authorize('admin', 'teacher'), validate(bulkAttendanceSchema), controller.bulkMark);
router.get('/defaulters', authorize('admin', 'teacher'), controller.getDefaulters);
router.get('/student/:studentId', controller.getStudentAttendance);

module.exports = router;
