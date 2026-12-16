const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const timetableService = require('../services/timetable.service');

module.exports = {
  getTimetable: asyncHandler(async (req, res) => {
    const data = await timetableService.getTimetable(req.user, req.query);
    return sendResponse(res, 200, 'Timetable fetched successfully', data);
  }),
  createSlot: asyncHandler(async (req, res) => {
    const data = await timetableService.createTimetableSlot(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Timetable slot created', data);
  }),
  deleteSlot: asyncHandler(async (req, res) => {
    await timetableService.deleteTimetableSlot(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Timetable slot removed');
  }),
};
