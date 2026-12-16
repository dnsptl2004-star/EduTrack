const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const reportsService = require('../services/reports.service');

async function handleExport(res, format, title, filenameBase, columns, rows) {
  if (format === 'csv') {
    const csv = reportsService.toCsv(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.csv"`);
    return res.status(200).send(csv);
  }
  if (format === 'pdf') {
    const pdf = await reportsService.toTablePdfBuffer(title, columns, rows);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.pdf"`);
    return res.status(200).send(pdf);
  }
  return sendResponse(res, 200, `${title} generated`, rows);
}

module.exports = {
  attendance: asyncHandler(async (req, res) => {
    const rows = await reportsService.getAttendanceReport(req.user, req.query);
    return handleExport(
      res,
      req.query.format,
      'Attendance Summary Report',
      'attendance-report',
      [
        { key: 'admission_no', label: 'Adm No' },
        { key: 'full_name', label: 'Student Name' },
        { key: 'class_name', label: 'Class' },
        { key: 'section_name', label: 'Sec' },
        { key: 'total_days', label: 'Total' },
        { key: 'attended_days', label: 'Attended' },
        { key: 'percentage', label: '%' },
      ],
      rows
    );
  }),
  defaulters: asyncHandler(async (req, res) => {
    const rows = await reportsService.getDefaultersReport(req.user, req.query);
    return handleExport(
      res,
      req.query.format,
      'Attendance Defaulters Report (<75%)',
      'defaulters-report',
      [
        { key: 'admission_no', label: 'Adm No' },
        { key: 'full_name', label: 'Student Name' },
        { key: 'class_name', label: 'Class' },
        { key: 'section_name', label: 'Sec' },
        { key: 'total_days', label: 'Total' },
        { key: 'attended_days', label: 'Attended' },
        { key: 'percentage', label: '%' },
      ],
      rows
    );
  }),
  results: asyncHandler(async (req, res) => {
    const rows = await reportsService.getResultsReport(req.query);
    return handleExport(
      res,
      req.query.format,
      'Examination Results Report',
      'results-report',
      [
        { key: 'admission_no', label: 'Adm No' },
        { key: 'full_name', label: 'Student Name' },
        { key: 'class_name', label: 'Class' },
        { key: 'section_name', label: 'Sec' },
        { key: 'total_obtained', label: 'Obtained' },
        { key: 'total_max', label: 'Max' },
        { key: 'percentage', label: '%' },
        { key: 'grade', label: 'Grade' },
        { key: 'result', label: 'Result' },
        { key: 'rank', label: 'Rank' },
      ],
      rows
    );
  }),
};
