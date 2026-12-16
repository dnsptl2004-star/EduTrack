const Joi = require('joi');

const createAssignmentSchema = Joi.object({
  title: Joi.string().min(3).max(180).trim().required(),
  description: Joi.string().min(5).trim().required(),
  classId: Joi.number().integer().positive().required(),
  sectionId: Joi.number().integer().positive().required(),
  subjectId: Joi.number().integer().positive().required(),
  dueDate: Joi.date().iso().required(),
  maxMarks: Joi.number().positive().max(1000).default(20),
});

const submitAssignmentSchema = Joi.object({
  submissionText: Joi.string().allow('', null).optional(),
  submissionLink: Joi.string().uri().allow('', null).optional(),
}).or('submissionText', 'submissionLink');

const gradeSubmissionSchema = Joi.object({
  marksObtained: Joi.number().min(0).required(),
  feedback: Joi.string().max(500).allow('', null).optional(),
});

module.exports = {
  createAssignmentSchema,
  submitAssignmentSchema,
  gradeSubmissionSchema,
};
