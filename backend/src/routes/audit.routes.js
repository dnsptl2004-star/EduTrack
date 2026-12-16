const express = require('express');
const controller = require('../controllers/audit.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize('admin'));

router.get('/', controller.listAuditLogs);

module.exports = router;
