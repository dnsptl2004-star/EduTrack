const express = require('express');
const controller = require('../controllers/academics.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createSessionSchema,
  createClassSchema,
  updateClassSchema,
  createSectionSchema,
  createSubjectSchema,
  assignClassSubjectSchema,
} = require('../validators/academics.validator');

const router = express.Router();
router.use(authenticate);

// Sessions
router.get('/sessions', controller.listSessions);
router.post('/sessions', authorize('admin'), validate(createSessionSchema), controller.createSession);
router.patch('/sessions/:id/current', authorize('admin'), controller.setCurrentSession);

// Classes
router.get('/classes', controller.listClasses);
router.post('/classes', authorize('admin'), validate(createClassSchema), controller.createClass);
router.put('/classes/:id', authorize('admin'), validate(updateClassSchema), controller.updateClass);
router.delete('/classes/:id', authorize('admin'), controller.deleteClass);

// Sections
router.get('/sections', controller.listSections);
router.post('/sections', authorize('admin'), validate(createSectionSchema), controller.createSection);
router.delete('/sections/:id', authorize('admin'), controller.deleteSection);

// Subjects
router.get('/subjects', controller.listSubjects);
router.post('/subjects', authorize('admin'), validate(createSubjectSchema), controller.createSubject);
router.put('/subjects/:id', authorize('admin'), validate(createSubjectSchema), controller.updateSubject);
router.delete('/subjects/:id', authorize('admin'), controller.deleteSubject);

// Class-Subjects
router.get('/class-subjects', controller.listClassSubjects);
router.post('/class-subjects', authorize('admin'), validate(assignClassSubjectSchema), controller.assignClassSubject);
router.delete('/class-subjects/:id', authorize('admin'), controller.removeClassSubject);

module.exports = router;
