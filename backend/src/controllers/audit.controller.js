const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const auditService = require('../services/audit.service');

module.exports = {
  listAuditLogs: asyncHandler(async (req, res) => {
    const data = await auditService.listAuditLogs(req.query);
    return sendResponse(res, 200, 'Audit logs fetched', data);
  }),
};
