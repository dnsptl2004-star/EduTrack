const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const studentsService = require('../services/students.service');

module.exports = {
  listStudents: asyncHandler(async (req, res) => {
    const data = await studentsService.listStudents(req.user, req.query);
    return sendResponse(res, 200, 'Students fetched successfully', data);
  }),
  getStudent: asyncHandler(async (req, res) => {
    const data = await studentsService.getStudentById(req.user, req.params.id);
    return sendResponse(res, 200, 'Student details fetched', data);
  }),
  admitStudent: asyncHandler(async (req, res) => {
    const data = await studentsService.admitStudent(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Student admitted successfully', data);
  }),
  updateStudent: asyncHandler(async (req, res) => {
    const data = await studentsService.updateStudent(req.params.id, req.body, req.user.id, req.ip);
    return sendResponse(res, 200, 'Student updated successfully', data);
  }),
  deleteStudent: asyncHandler(async (req, res) => {
    await studentsService.softDeleteStudent(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Student deactivated successfully');
  }),
  linkGuardian: asyncHandler(async (req, res) => {
    const data = await studentsService.linkGuardian(req.params.id, req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Guardian linked successfully', data);
  }),
  bulkImport: asyncHandler(async (req, res) => {
    const report = await studentsService.bulkImportStudents(req.body.csvText, req.user.id, req.ip);
    return sendResponse(res, 200, 'Bulk student import processed', report);
  }),
};
