const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const authService = require('../services/auth.service');

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.email, req.body.password, req.ip);
  return sendResponse(res, 200, 'Login successful', result);
});

const me = asyncHandler(async (req, res) => {
  const profile = await authService.getMe(req.user);
  return sendResponse(res, 200, 'Profile fetched successfully', profile);
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(
    req.user.id,
    req.body.currentPassword,
    req.body.newPassword,
    req.ip
  );
  return sendResponse(res, 200, 'Password changed successfully');
});

module.exports = { login, me, changePassword };
