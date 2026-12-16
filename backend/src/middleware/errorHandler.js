const logger = require('../config/logger');
const ApiError = require('../utils/ApiError');

function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Central Express error handler returning standardized JSON error payloads.
 */
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  const errors = err.errors || null;

  // Map common MySQL constraint errors to clear client errors
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    const msg = String(err.message || '');
    if (msg.includes('uq_users_email')) message = 'Email address is already registered';
    else if (msg.includes('uq_students_admission_no')) message = 'Admission number already exists';
    else if (msg.includes('uq_students_section_roll')) message = 'Roll number is already assigned in this section';
    else if (msg.includes('uq_teachers_emp_code')) message = 'Employee code already exists';
    else message = 'Duplicate record already exists';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    statusCode = 400;
    message = 'Invalid or referenced record constraint failed';
  } else if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    statusCode = 400;
    message = 'Database constraint check failed';
  }

  if (statusCode >= 500) {
    logger.error(message, {
      stack: err.stack,
      url: req.originalUrl,
      method: req.method,
    });
  }

  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    errors,
  });
}

module.exports = { notFoundHandler, errorHandler };
