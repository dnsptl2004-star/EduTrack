const Joi = require('joi');

const createTimetableSchema = Joi.object({
  classId: Joi.number().integer().positive().required(),
  sectionId: Joi.number().integer().positive().required(),
  subjectId: Joi.number().integer().positive().required(),
  teacherId: Joi.number().integer().positive().required(),
  dayOfWeek: Joi.string()
    .valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')
    .required(),
  periodNumber: Joi.number().integer().min(1).max(10).required(),
  startTime: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).required(),
  endTime: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).required(),
  roomNo: Joi.string().max(30).allow('', null).optional(),
});

module.exports = { createTimetableSchema };
