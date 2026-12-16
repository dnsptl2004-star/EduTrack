const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const announcementsService = require('../services/announcements.service');

module.exports = {
  list: asyncHandler(async (req, res) => {
    const data = await announcementsService.listAnnouncements(req.user, req.query);
    return sendResponse(res, 200, 'Announcements fetched', data);
  }),
  create: asyncHandler(async (req, res) => {
    const data = await announcementsService.createAnnouncement(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Announcement published', data);
  }),
  remove: asyncHandler(async (req, res) => {
    await announcementsService.deleteAnnouncement(req.params.id, req.user.id, req.ip);
    return sendResponse(res, 200, 'Announcement deleted');
  }),
};
