const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const teachersService = require('../services/teachers.service');

module.exports = {
  listTeachers: asyncHandler(async (req, res) => {
    const data = await teachersService.listTeachers(req.user, req.query);
    return sendResponse(res, 200, 'Teachers fetched successfully', data);
  }),
  createTeacher: asyncHandler(async (req, res) => {
    const data = await teachersService.createTeacher(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Teacher created successfully', data);
  }),
  updateTeacher: asyncHandler(async (req, res) => {
    const data = await teachersService.updateTeacher(req.params.id, req.body, req.user.id, req.ip);
    return sendResponse(res, 200, 'Teacher updated successfully', data);
  }),
  deleteTeacher: asyncHandler(async (req, res) => {
    await teachersService.softDeleteTeacher(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Teacher deactivated successfully');
  }),
  getWorkload: asyncHandler(async (req, res) => {
    const data = await teachersService.getTeacherWorkload(req.user, req.params.id);
    return sendResponse(res, 200, 'Teacher workload fetched', data);
  }),
  listAssignments: asyncHandler(async (req, res) => {
    const data = await teachersService.listTeacherAssignments(req.user, req.query);
    return sendResponse(res, 200, 'Teacher assignments fetched', data);
  }),
  assignTeacher: asyncHandler(async (req, res) => {
    const data = await teachersService.assignTeacher(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Teacher assigned successfully', data);
  }),
  removeAssignment: asyncHandler(async (req, res) => {
    await teachersService.removeTeacherAssignment(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Teacher assignment removed');
  }),
};
