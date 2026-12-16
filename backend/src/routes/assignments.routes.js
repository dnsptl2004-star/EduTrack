const express = require('express');
const controller = require('../controllers/assignments.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createAssignmentSchema,
  submitAssignmentSchema,
  gradeSubmissionSchema,
} = require('../validators/assignments.validator');

const router = express.Router();
router.use(authenticate);

router.get('/', controller.listAssignments);
router.post('/', authorize('admin', 'teacher'), validate(createAssignmentSchema), controller.createAssignment);
router.delete('/:id', authorize('admin', 'teacher'), controller.deleteAssignment);
router.post('/:id/submit', authorize('student'), validate(submitAssignmentSchema), controller.submitAssignment);
router.get('/:id/submissions', authorize('admin', 'teacher'), controller.getSubmissions);
router.patch('/submissions/:submissionId/grade', authorize('admin', 'teacher'), validate(gradeSubmissionSchema), controller.gradeSubmission);

module.exports = router;
