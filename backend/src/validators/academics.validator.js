const Joi = require('joi');

const createSessionSchema = Joi.object({
  name: Joi.string().min(4).max(50).trim().required(),
  startDate: Joi.date().iso().required(),
  endDate: Joi.date().iso().greater(Joi.ref('startDate')).required(),
  isCurrent: Joi.boolean().optional(),
});

const createClassSchema = Joi.object({
  sessionId: Joi.number().integer().positive().required(),
  name: Joi.string().min(2).max(60).trim().required(),
  code: Joi.string().min(2).max(20).trim().uppercase().required(),
});

const updateClassSchema = Joi.object({
  name: Joi.string().min(2).max(60).trim().required(),
  code: Joi.string().min(2).max(20).trim().uppercase().required(),
});

const createSectionSchema = Joi.object({
  classId: Joi.number().integer().positive().required(),
  name: Joi.string().min(1).max(20).trim().uppercase().required(),
  capacity: Joi.number().integer().min(1).max(500).default(40),
});

const createSubjectSchema = Joi.object({
  code: Joi.string().min(2).max(20).trim().uppercase().required(),
  name: Joi.string().min(2).max(120).trim().required(),
  credits: Joi.number().integer().min(1).max(12).default(4),
});

const assignClassSubjectSchema = Joi.object({
  classId: Joi.number().integer().positive().required(),
  subjectId: Joi.number().integer().positive().required(),
});

module.exports = {
  createSessionSchema,
  createClassSchema,
  updateClassSchema,
  createSectionSchema,
  createSubjectSchema,
  assignClassSubjectSchema,
};
