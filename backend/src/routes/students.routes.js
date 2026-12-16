const express = require('express');
const controller = require('../controllers/students.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createStudentSchema,
  updateStudentSchema,
  linkGuardianSchema,
  bulkImportSchema,
} = require('../validators/students.validator');

const router = express.Router();
router.use(authenticate);

router.get('/', controller.listStudents);
router.post('/bulk-import', authorize('admin'), validate(bulkImportSchema), controller.bulkImport);
router.post('/', authorize('admin'), validate(createStudentSchema), controller.admitStudent);
router.get('/:id', controller.getStudent);
router.put('/:id', authorize('admin'), validate(updateStudentSchema), controller.updateStudent);
router.delete('/:id', authorize('admin'), controller.deleteStudent);
router.post('/:id/guardians', authorize('admin'), validate(linkGuardianSchema), controller.linkGuardian);

module.exports = router;
