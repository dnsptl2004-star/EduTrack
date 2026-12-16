const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const academicsService = require('../services/academics.service');

module.exports = {
  listSessions: asyncHandler(async (req, res) => {
    const data = await academicsService.listSessions();
    return sendResponse(res, 200, 'Academic sessions fetched', data);
  }),
  createSession: asyncHandler(async (req, res) => {
    const data = await academicsService.createSession(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Academic session created', data);
  }),
  setCurrentSession: asyncHandler(async (req, res) => {
    const data = await academicsService.setCurrentSession(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Current academic session updated', data);
  }),
  listClasses: asyncHandler(async (req, res) => {
    const data = await academicsService.listClasses(req.query.sessionId);
    return sendResponse(res, 200, 'Classes fetched', data);
  }),
  createClass: asyncHandler(async (req, res) => {
    const data = await academicsService.createClass(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Class created', data);
  }),
  updateClass: asyncHandler(async (req, res) => {
    const data = await academicsService.updateClass(req.params.id, req.body, req.user.id, req.ip);
    return sendResponse(res, 200, 'Class updated', data);
  }),
  deleteClass: asyncHandler(async (req, res) => {
    await academicsService.deleteClass(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Class deleted');
  }),
  listSections: asyncHandler(async (req, res) => {
    const data = await academicsService.listSections(req.query.classId);
    return sendResponse(res, 200, 'Sections fetched', data);
  }),
  createSection: asyncHandler(async (req, res) => {
    const data = await academicsService.createSection(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Section created', data);
  }),
  deleteSection: asyncHandler(async (req, res) => {
    await academicsService.deleteSection(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Section deleted');
  }),
  listSubjects: asyncHandler(async (req, res) => {
    const data = await academicsService.listSubjects();
    return sendResponse(res, 200, 'Subjects fetched', data);
  }),
  createSubject: asyncHandler(async (req, res) => {
    const data = await academicsService.createSubject(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Subject created', data);
  }),
  updateSubject: asyncHandler(async (req, res) => {
    const data = await academicsService.updateSubject(req.params.id, req.body, req.user.id, req.ip);
    return sendResponse(res, 200, 'Subject updated', data);
  }),
  deleteSubject: asyncHandler(async (req, res) => {
    await academicsService.deleteSubject(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Subject deleted');
  }),
  listClassSubjects: asyncHandler(async (req, res) => {
    const data = await academicsService.listClassSubjects(req.query.classId);
    return sendResponse(res, 200, 'Class subjects fetched', data);
  }),
  assignClassSubject: asyncHandler(async (req, res) => {
    const data = await academicsService.assignClassSubject(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Subject assigned to class', data);
  }),
  removeClassSubject: asyncHandler(async (req, res) => {
    await academicsService.removeClassSubject(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Class subject mapping removed');
  }),
};
