const express = require('express');
const usersController = require('../controllers/users.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createUserSchema,
  updateUserStatusSchema,
  resetPasswordSchema,
} = require('../validators/auth.validator');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', usersController.listUsers);
router.post('/', validate(createUserSchema), usersController.createUser);
router.patch('/:id/status', validate(updateUserStatusSchema), usersController.updateUserStatus);
router.patch('/:id/reset-password', validate(resetPasswordSchema), usersController.resetPassword);

module.exports = router;
