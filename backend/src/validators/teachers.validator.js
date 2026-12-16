const Joi = require('joi');

const createTeacherSchema = Joi.object({
  fullName: Joi.string().min(2).max(120).trim().required(),
  email: Joi.string().email().trim().lowercase().required(),
  password: Joi.string().min(6).max(128).default('Demo@123'),
  phone: Joi.string().max(20).allow('', null).optional(),
  employeeCode: Joi.string().min(3).max(30).trim().required(),
  department: Joi.string().min(2).max(80).trim().required(),
  qualification: Joi.string().min(2).max(120).trim().required(),
  joiningDate: Joi.date().iso().required(),
});

const updateTeacherSchema = Joi.object({
  fullName: Joi.string().min(2).max(120).trim().required(),
  phone: Joi.string().max(20).allow('', null).optional(),
  department: Joi.string().min(2).max(80).trim().required(),
  qualification: Joi.string().min(2).max(120).trim().required(),
});

const assignTeacherSchema = Joi.object({
  teacherId: Joi.number().integer().positive().required(),
  classId: Joi.number().integer().positive().required(),
  sectionId: Joi.number().integer().positive().required(),
  subjectId: Joi.number().integer().positive().required(),
});

module.exports = {
  createTeacherSchema,
  updateTeacherSchema,
  assignTeacherSchema,
};
