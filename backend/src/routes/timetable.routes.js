const express = require('express');
const controller = require('../controllers/timetable.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { createTimetableSchema } = require('../validators/timetable.validator');

const router = express.Router();
router.use(authenticate);

router.get('/', controller.getTimetable);
router.post('/', authorize('admin'), validate(createTimetableSchema), controller.createSlot);
router.delete('/:id', authorize('admin'), controller.deleteSlot);

module.exports = router;
