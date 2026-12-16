const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const usersService = require('../services/users.service');

const listUsers = asyncHandler(async (req, res) => {
  const data = await usersService.listUsers(req.query);
  return sendResponse(res, 200, 'Users fetched successfully', data);
});

const createUser = asyncHandler(async (req, res) => {
  const user = await usersService.createUser(req.body, req.user.id, req.ip);
  return sendResponse(res, 201, 'User created successfully', user);
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const updated = await usersService.updateUserStatus(
    req.params.id,
    req.body.isActive,
    req.user.id,
    req.ip
  );
  return sendResponse(res, 200, 'User status updated successfully', updated);
});

const resetPassword = asyncHandler(async (req, res) => {
  await usersService.resetUserPassword(
    req.params.id,
    req.body.newPassword,
    req.user.id,
    req.ip
  );
  return sendResponse(res, 200, 'User password reset successfully');
});

module.exports = {
  listUsers,
  createUser,
  updateUserStatus,
  resetPassword,
};
