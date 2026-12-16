const Joi = require('joi');

const createStudentSchema = Joi.object({
  fullName: Joi.string().min(2).max(120).trim().required(),
  email: Joi.string().email().trim().lowercase().required(),
  password: Joi.string().min(6).max(128).default('Demo@123'),
  phone: Joi.string().max(20).allow('', null).optional(),
  admissionNo: Joi.string().min(3).max(30).trim().required(),
  rollNo: Joi.string().min(1).max(20).trim().required(),
  classId: Joi.number().integer().positive().required(),
  sectionId: Joi.number().integer().positive().required(),
  dateOfBirth: Joi.date().iso().allow(null, '').optional(),
  gender: Joi.string().valid('Male', 'Female', 'Other').default('Male'),
  address: Joi.string().max(255).allow('', null).optional(),
  admissionDate: Joi.date().iso().required(),
  guardian: Joi.object({
    fullName: Joi.string().min(2).max(120).trim().required(),
    email: Joi.string().email().trim().lowercase().required(),
    password: Joi.string().min(6).max(128).default('Demo@123'),
    phone: Joi.string().max(20).allow('', null).optional(),
    occupation: Joi.string().max(100).allow('', null).optional(),
    relationship: Joi.string().valid('Father', 'Mother', 'Guardian').default('Guardian'),
  }).optional(),
});

const updateStudentSchema = Joi.object({
  fullName: Joi.string().min(2).max(120).trim().required(),
  phone: Joi.string().max(20).allow('', null).optional(),
  rollNo: Joi.string().min(1).max(20).trim().required(),
  classId: Joi.number().integer().positive().required(),
  sectionId: Joi.number().integer().positive().required(),
  dateOfBirth: Joi.date().iso().allow(null, '').optional(),
  gender: Joi.string().valid('Male', 'Female', 'Other').required(),
  address: Joi.string().max(255).allow('', null).optional(),
});

const linkGuardianSchema = Joi.object({
  fullName: Joi.string().min(2).max(120).trim().optional(),
  email: Joi.string().email().trim().lowercase().required(),
  password: Joi.string().min(6).max(128).default('Demo@123'),
  phone: Joi.string().max(20).allow('', null).optional(),
  occupation: Joi.string().max(100).allow('', null).optional(),
  relationship: Joi.string().valid('Father', 'Mother', 'Guardian').default('Guardian'),
});

const bulkImportSchema = Joi.object({
  csvText: Joi.string().min(10).required(),
});

module.exports = {
  createStudentSchema,
  updateStudentSchema,
  linkGuardianSchema,
  bulkImportSchema,
};
