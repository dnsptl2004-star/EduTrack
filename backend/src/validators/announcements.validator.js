const Joi = require('joi');

const createAnnouncementSchema = Joi.object({
  title: Joi.string().min(3).max(180).trim().required(),
  content: Joi.string().min(5).trim().required(),
  targetType: Joi.string().valid('all', 'role', 'class').default('all'),
  targetRole: Joi.when('targetType', {
    is: 'role',
    then: Joi.string().valid('admin', 'teacher', 'student', 'parent').required(),
    otherwise: Joi.valid(null, '').optional(),
  }),
  targetClassId: Joi.when('targetType', {
    is: 'class',
    then: Joi.number().integer().positive().required(),
    otherwise: Joi.valid(null, '').optional(),
  }),
  expiresAt: Joi.date().iso().allow(null, '').optional(),
});

module.exports = { createAnnouncementSchema };
