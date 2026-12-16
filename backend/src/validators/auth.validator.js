const Joi = require('joi');

const loginSchema = Joi.object({
  email: Joi.string().email().trim().lowercase().required(),
  password: Joi.string().min(4).max(128).required(),
});

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(6).max(128).required(),
});

const createUserSchema = Joi.object({
  fullName: Joi.string().min(2).max(120).trim().required(),
  email: Joi.string().email().trim().lowercase().required(),
  password: Joi.string().min(6).max(128).required(),
  role: Joi.string().valid('admin', 'teacher', 'student', 'parent').required(),
  phone: Joi.string().max(20).allow('', null).optional(),
});

const updateUserStatusSchema = Joi.object({
  isActive: Joi.boolean().required(),
});

const resetPasswordSchema = Joi.object({
  newPassword: Joi.string().min(6).max(128).required(),
});

module.exports = {
  loginSchema,
  changePasswordSchema,
  createUserSchema,
  updateUserStatusSchema,
  resetPasswordSchema,
};
