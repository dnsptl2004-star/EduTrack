const Joi = require('joi');

const createExamSchema = Joi.object({
  sessionId: Joi.number().integer().positive().required(),
  name: Joi.string().min(3).max(120).trim().required(),
  examType: Joi.string().valid('unit_test', 'mid_term', 'final', 'practical').default('mid_term'),
  startDate: Joi.date().iso().required(),
  endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
  isPublished: Joi.boolean().default(true),
});

const addExamSubjectSchema = Joi.object({
  classId: Joi.number().integer().positive().required(),
  subjectId: Joi.number().integer().positive().required(),
  examDate: Joi.date().iso().required(),
  maxMarks: Joi.number().positive().max(1000).default(100),
  passMarks: Joi.number().min(0).max(Joi.ref('maxMarks')).default(40),
});

const bulkMarksSchema = Joi.object({
  sectionId: Joi.number().integer().positive().required(),
  subjectId: Joi.number().integer().positive().required(),
  marks: Joi.array()
    .items(
      Joi.object({
        studentId: Joi.number().integer().positive().required(),
        marksObtained: Joi.number().min(0).required(),
        remarks: Joi.string().max(200).allow('', null).optional(),
      })
    )
    .min(1)
    .required(),
});

module.exports = {
  createExamSchema,
  addExamSubjectSchema,
  bulkMarksSchema,
};
