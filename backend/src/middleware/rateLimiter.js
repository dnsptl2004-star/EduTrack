const rateLimit = require('express-rate-limit');

/**
 * Strict login rate limiter: maximum 5 attempts per minute per IP address.
 */
const loginRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many login attempts from this IP. Please try again after 1 minute.',
      data: null,
      errors: null,
    });
  },
});

/**
 * General API rate limiter to prevent abuse.
 */
const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests. Please slow down.',
      data: null,
      errors: null,
    });
  },
});

module.exports = { loginRateLimiter, apiRateLimiter };
