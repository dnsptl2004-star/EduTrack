/**
 * Standard API response formatter: { success, message, data, errors }
 */
function sendResponse(res, statusCode, message, data = null, errors = null) {
  return res.status(statusCode).json({
    success: statusCode >= 200 && statusCode < 300,
    message,
    data,
    errors,
  });
}

module.exports = { sendResponse };
