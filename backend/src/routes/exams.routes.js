const express = require('express');
const controller = require('../controllers/exams.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createExamSchema,
  addExamSubjectSchema,
  bulkMarksSchema,
} = require('../validators/exams.validator');

const router = express.Router();
router.use(authenticate);

router.get('/', controller.listExams);
router.post('/', authorize('admin'), validate(createExamSchema), controller.createExam);
router.post('/:id/subjects', authorize('admin'), validate(addExamSubjectSchema), controller.addExamSubject);
router.get('/:id/marks-sheet', authorize('admin', 'teacher'), controller.getMarksSheet);
router.post('/:id/marks', authorize('admin', 'teacher'), validate(bulkMarksSchema), controller.enterMarks);
router.get('/:id/results', authorize('admin', 'teacher'), controller.getResults);
router.get('/:id/results.csv', authorize('admin', 'teacher'), controller.exportResultsCsv);
router.get('/:id/student/:studentId/result', controller.getStudentResult);
router.get('/:id/student/:studentId/report-card.pdf', controller.downloadReportCardPdf);

module.exports = router;
