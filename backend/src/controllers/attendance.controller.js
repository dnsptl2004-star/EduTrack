const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const attendanceService = require('../services/attendance.service');

module.exports = {
  getSheet: asyncHandler(async (req, res) => {
    const data = await attendanceService.getSectionAttendanceSheet(
      req.user,
      req.query.sectionId,
      req.query.date
    );
    return sendResponse(res, 200, 'Attendance sheet fetched', data);
  }),
  bulkMark: asyncHandler(async (req, res) => {
    const data = await attendanceService.bulkMarkAttendance(req.user, req.body, req.ip);
    return sendResponse(res, 200, 'Attendance saved successfully', data);
  }),
  getStudentAttendance: asyncHandler(async (req, res) => {
    const data = await attendanceService.getStudentAttendance(
      req.user,
      req.params.studentId,
      req.query.month
    );
    return sendResponse(res, 200, 'Student attendance fetched', data);
  }),
  getDefaulters: asyncHandler(async (req, res) => {
    const data = await attendanceService.getDefaulters(req.user, req.query);
    return sendResponse(res, 200, 'Low-attendance defaulters fetched', data);
  }),
};
