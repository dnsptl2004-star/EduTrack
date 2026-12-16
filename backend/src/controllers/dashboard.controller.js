const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const dashboardService = require('../services/dashboard.service');

module.exports = {
  admin: asyncHandler(async (req, res) => {
    const data = await dashboardService.getAdminDashboard(req.user);
    return sendResponse(res, 200, 'Admin dashboard loaded', data);
  }),
  teacher: asyncHandler(async (req, res) => {
    const data = await dashboardService.getTeacherDashboard(req.user);
    return sendResponse(res, 200, 'Teacher dashboard loaded', data);
  }),
  student: asyncHandler(async (req, res) => {
    const data = await dashboardService.getStudentDashboard(req.user);
    return sendResponse(res, 200, 'Student dashboard loaded', data);
  }),
  parent: asyncHandler(async (req, res) => {
    const data = await dashboardService.getParentDashboard(req.user, req.query.studentId);
    return sendResponse(res, 200, 'Parent dashboard loaded', data);
  }),
};
