const express = require('express');
const controller = require('../controllers/teachers.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createTeacherSchema,
  updateTeacherSchema,
  assignTeacherSchema,
} = require('../validators/teachers.validator');

const router = express.Router();
router.use(authenticate);

router.get('/assignments', authorize('admin', 'teacher'), controller.listAssignments);
router.post('/assignments', authorize('admin'), validate(assignTeacherSchema), controller.assignTeacher);
router.delete('/assignments/:id', authorize('admin'), controller.removeAssignment);

router.get('/', authorize('admin', 'teacher'), controller.listTeachers);
router.post('/', authorize('admin'), validate(createTeacherSchema), controller.createTeacher);
router.get('/:id/workload', authorize('admin', 'teacher'), controller.getWorkload);
router.put('/:id', authorize('admin'), validate(updateTeacherSchema), controller.updateTeacher);
router.delete('/:id', authorize('admin'), controller.deleteTeacher);

module.exports = router;
