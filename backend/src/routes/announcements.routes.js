const express = require('express');
const controller = require('../controllers/announcements.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { createAnnouncementSchema } = require('../validators/announcements.validator');

const router = express.Router();
router.use(authenticate);

router.get('/', controller.list);
router.post('/', authorize('admin'), validate(createAnnouncementSchema), controller.create);
router.delete('/:id', authorize('admin'), controller.remove);

module.exports = router;
