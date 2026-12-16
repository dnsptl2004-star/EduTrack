const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const assignmentsService = require('../services/assignments.service');

module.exports = {
  listAssignments: asyncHandler(async (req, res) => {
    const data = await assignmentsService.listAssignments(req.user, req.query);
    return sendResponse(res, 200, 'Assignments fetched successfully', data);
  }),
  createAssignment: asyncHandler(async (req, res) => {
    const data = await assignmentsService.createAssignment(req.user, req.body, req.ip);
    return sendResponse(res, 201, 'Assignment created successfully', data);
  }),
  deleteAssignment: asyncHandler(async (req, res) => {
    await assignmentsService.deleteAssignment(req.user, req.params.id, req.ip);
    return sendResponse(res, 200, 'Assignment deleted');
  }),
  submitAssignment: asyncHandler(async (req, res) => {
    const data = await assignmentsService.submitAssignment(req.user, req.params.id, req.body, req.ip);
    return sendResponse(res, 200, 'Assignment submitted successfully', data);
  }),
  getSubmissions: asyncHandler(async (req, res) => {
    const data = await assignmentsService.getSubmissions(req.user, req.params.id);
    return sendResponse(res, 200, 'Submissions fetched', data);
  }),
  gradeSubmission: asyncHandler(async (req, res) => {
    const data = await assignmentsService.gradeSubmission(req.user, req.params.submissionId, req.body, req.ip);
    return sendResponse(res, 200, 'Submission graded successfully', data);
  }),
};
