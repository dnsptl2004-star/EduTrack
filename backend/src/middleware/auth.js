const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Verifies Bearer JWT token and loads active user profile without password hash.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token is required');
  }

  const token = authHeader.slice(7).trim();
  let decoded;
  try {
    decoded = jwt.verify(token, env.jwt.secret);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired authentication token');
  }

  const users = await query(
    'SELECT id, full_name, email, role, phone, is_active FROM users WHERE id = ? LIMIT 1',
    [decoded.userId]
  );

  if (!users || users.length === 0) {
    throw new ApiError(401, 'User account not found');
  }

  const user = users[0];
  if (!user.is_active) {
    throw new ApiError(403, 'User account is deactivated. Contact administrator.');
  }

  req.user = user;
  next();
});

/**
 * Restricts route access to one or more allowed roles.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to access this resource'));
    }
    return next();
  };
}

module.exports = { authenticate, authorize };
