const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const examsService = require('../services/exams.service');

module.exports = {
  listExams: asyncHandler(async (req, res) => {
    const data = await examsService.listExams(req.query);
    return sendResponse(res, 200, 'Exams fetched successfully', data);
  }),
  createExam: asyncHandler(async (req, res) => {
    const data = await examsService.createExam(req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Exam created successfully', data);
  }),
  addExamSubject: asyncHandler(async (req, res) => {
    const data = await examsService.addExamSubject(req.params.id, req.body, req.user.id, req.ip);
    return sendResponse(res, 201, 'Exam subject scheduled', data);
  }),
  getMarksSheet: asyncHandler(async (req, res) => {
    const data = await examsService.getMarksSheet(
      req.user,
      req.params.id,
      req.query.sectionId,
      req.query.subjectId
    );
    return sendResponse(res, 200, 'Marks sheet fetched', data);
  }),
  enterMarks: asyncHandler(async (req, res) => {
    const data = await examsService.enterMarks(req.user, req.params.id, req.body, req.ip);
    return sendResponse(res, 200, 'Marks saved successfully', data);
  }),
  getResults: asyncHandler(async (req, res) => {
    const data = await examsService.computeExamResults(req.params.id, req.query);
    return sendResponse(res, 200, 'Exam results computed', data);
  }),
  getStudentResult: asyncHandler(async (req, res) => {
    const data = await examsService.getStudentExamResult(req.user, req.params.id, req.params.studentId);
    return sendResponse(res, 200, 'Student exam result fetched', data);
  }),
  downloadReportCardPdf: asyncHandler(async (req, res) => {
    const pdfBuffer = await examsService.buildReportCardPdfBuffer(req.user, req.params.id, req.params.studentId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="report-card-exam-${req.params.id}-student-${req.params.studentId}.pdf"`);
    return res.status(200).send(pdfBuffer);
  }),
  exportResultsCsv: asyncHandler(async (req, res) => {
    const csv = await examsService.exportResultsCsv(req.params.id, req.query);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="exam-${req.params.id}-results.csv"`);
    return res.status(200).send(csv);
  }),
};
