const logger = require('../config/logger');

/**
 * Logs incoming HTTP requests and response latency.
 */
function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - start;
    logger.info(`${req.method} ${req.originalUrl}`, {
      statusCode: res.statusCode,
      durationMs,
      ip: req.ip,
      userId: req.user ? req.user.id : null,
    });
  });
  next();
}

module.exports = requestLogger;
