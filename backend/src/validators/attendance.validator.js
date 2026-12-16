const Joi = require('joi');

const bulkAttendanceSchema = Joi.object({
  classId: Joi.number().integer().positive().required(),
  sectionId: Joi.number().integer().positive().required(),
  attendanceDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  records: Joi.array()
    .items(
      Joi.object({
        studentId: Joi.number().integer().positive().required(),
        status: Joi.string().valid('present', 'absent', 'late', 'excused').required(),
        remarks: Joi.string().max(200).allow('', null).optional(),
      })
    )
    .min(1)
    .required(),
});

module.exports = { bulkAttendanceSchema };
