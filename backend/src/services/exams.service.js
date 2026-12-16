const PDFDocument = require('pdfkit');
const { Parser } = require('json2csv');
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { calculateGrade } = require('../utils/grades');
const { logAudit } = require('./audit.service');
const {
  getTeacherByUserId,
  assertTeacherOwnsSection,
  assertCanAccessStudent,
} = require('./ownership.service');

async function listExams(queryParams) {
  const where = ['e.is_active = 1'];
  const params = [];
  if (queryParams.sessionId) {
    where.push('e.session_id = ?');
    params.push(Number(queryParams.sessionId));
  }

  const exams = await query(
    `SELECT e.*, s.name AS session_name
     FROM exams e
     JOIN academic_sessions s ON s.id = e.session_id
     WHERE ${where.join(' AND ')}
     ORDER BY e.start_date DESC`,
    params
  );

  const examIds = exams.map((e) => e.id);
  let subjects = [];
  if (examIds.length) {
    const placeholders = examIds.map(() => '?').join(',');
    subjects = await query(
      `SELECT es.*, c.name AS class_name, sub.code AS subject_code, sub.name AS subject_name
       FROM exam_subjects es
       JOIN classes c ON c.id = es.class_id
       JOIN subjects sub ON sub.id = es.subject_id
       WHERE es.exam_id IN (${placeholders})
       ORDER BY es.exam_date ASC`,
      examIds
    );
  }

  const byExam = new Map();
  subjects.forEach((s) => {
    if (!byExam.has(s.exam_id)) byExam.set(s.exam_id, []);
    byExam.get(s.exam_id).push(s);
  });

  return exams.map((e) => ({
    ...e,
    is_published: Boolean(e.is_published),
    subjects: byExam.get(e.id) || [],
  }));
}

async function createExam(data, adminId, ipAddress) {
  const result = await query(
    'INSERT INTO exams (session_id, name, exam_type, start_date, end_date, is_published, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)',
    [data.sessionId, data.name, data.examType, data.startDate, data.endDate, data.isPublished ? 1 : 0]
  );
  await logAudit({
    userId: adminId,
    action: 'EXAM_CREATED',
    entityType: 'exams',
    entityId: result.insertId,
    details: { name: data.name },
    ipAddress,
  });
  const rows = await query('SELECT * FROM exams WHERE id = ? LIMIT 1', [result.insertId]);
  return rows[0];
}

async function addExamSubject(examId, data, adminId, ipAddress) {
  const exams = await query('SELECT id FROM exams WHERE id = ? AND is_active = 1 LIMIT 1', [examId]);
  if (!exams.length) throw new ApiError(404, 'Exam not found');

  await query(
    `INSERT INTO exam_subjects (exam_id, class_id, subject_id, exam_date, max_marks, pass_marks)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE exam_date = VALUES(exam_date), max_marks = VALUES(max_marks), pass_marks = VALUES(pass_marks)`,
    [examId, data.classId, data.subjectId, data.examDate, data.maxMarks, data.passMarks]
  );

  await logAudit({
    userId: adminId,
    action: 'EXAM_SUBJECT_ADDED',
    entityType: 'exam_subjects',
    entityId: `${examId}:${data.classId}:${data.subjectId}`,
    details: data,
    ipAddress,
  });

  return { examId: Number(examId), ...data };
}

async function getMarksSheet(user, examId, sectionId, subjectId) {
  if (!sectionId || !subjectId) {
    throw new ApiError(400, 'sectionId and subjectId are required');
  }

  const secRows = await query('SELECT id, class_id FROM sections WHERE id = ? AND is_active = 1 LIMIT 1', [sectionId]);
  if (!secRows.length) throw new ApiError(404, 'Section not found');

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    await assertTeacherOwnsSection(teacher.id, Number(sectionId), Number(subjectId));
  }

  const esRows = await query(
    'SELECT * FROM exam_subjects WHERE exam_id = ? AND class_id = ? AND subject_id = ? LIMIT 1',
    [examId, secRows[0].class_id, subjectId]
  );
  if (!esRows.length) {
    throw new ApiError(404, 'Subject is not scheduled in this exam for the selected class');
  }

  const students = await query(
    `SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
            m.marks_obtained, m.remarks
     FROM students st
     JOIN users u ON u.id = st.user_id AND u.is_active = 1
     LEFT JOIN marks m ON m.student_id = st.id AND m.exam_subject_id = ?
     WHERE st.section_id = ? AND st.is_active = 1
     ORDER BY st.roll_no ASC`,
    [esRows[0].id, sectionId]
  );

  return {
    examSubject: esRows[0],
    students,
  };
}

async function enterMarks(user, examId, data, ipAddress) {
  const secRows = await query('SELECT id, class_id FROM sections WHERE id = ? AND is_active = 1 LIMIT 1', [data.sectionId]);
  if (!secRows.length) throw new ApiError(404, 'Section not found');

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    await assertTeacherOwnsSection(teacher.id, data.sectionId, data.subjectId);
  }

  const esRows = await query(
    'SELECT * FROM exam_subjects WHERE exam_id = ? AND class_id = ? AND subject_id = ? LIMIT 1',
    [examId, secRows[0].class_id, data.subjectId]
  );
  if (!esRows.length) {
    throw new ApiError(404, 'Subject is not scheduled in this exam for this class');
  }
  const examSubject = esRows[0];
  const maxMarks = Number(examSubject.max_marks);

  for (const row of data.marks) {
    if (Number(row.marksObtained) > maxMarks || Number(row.marksObtained) < 0) {
      throw new ApiError(400, `Marks for student ${row.studentId} must be between 0 and ${maxMarks}`);
    }
  }

  await withTransaction(async (conn) => {
    for (const row of data.marks) {
      await conn.execute(
        `INSERT INTO marks (exam_subject_id, student_id, marks_obtained, remarks, entered_by)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE marks_obtained = VALUES(marks_obtained), remarks = VALUES(remarks), entered_by = VALUES(entered_by)`,
        [examSubject.id, row.studentId, row.marksObtained, row.remarks || null, user.id]
      );
    }
  });

  await logAudit({
    userId: user.id,
    action: 'MARKS_UPDATED',
    entityType: 'marks',
    entityId: `exam:${examId}:es:${examSubject.id}`,
    details: { examId: Number(examId), sectionId: data.sectionId, subjectId: data.subjectId, count: data.marks.length },
    ipAddress,
  });

  return { examSubjectId: examSubject.id, savedCount: data.marks.length };
}

/**
 * Aggregates exam marks per student, computes grade, pass/fail, and dense class rank.
 */
async function computeExamResults(examId, filters = {}) {
  const exams = await query('SELECT * FROM exams WHERE id = ? AND is_active = 1 LIMIT 1', [examId]);
  if (!exams.length) throw new ApiError(404, 'Exam not found');

  const where = ['es.exam_id = ?', 'st.is_active = 1'];
  const params = [examId];

  if (filters.classId) {
    where.push('st.class_id = ?');
    params.push(Number(filters.classId));
  }
  if (filters.sectionId) {
    where.push('st.section_id = ?');
    params.push(Number(filters.sectionId));
  }

  const rawRows = await query(
    `SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
            st.class_id, c.name AS class_name, st.section_id, sec.name AS section_name,
            sub.id AS subject_id, sub.code AS subject_code, sub.name AS subject_name,
            es.max_marks, es.pass_marks, m.marks_obtained, m.remarks
     FROM marks m
     JOIN exam_subjects es ON es.id = m.exam_subject_id
     JOIN subjects sub ON sub.id = es.subject_id
     JOIN students st ON st.id = m.student_id
     JOIN users u ON u.id = st.user_id
     JOIN classes c ON c.id = st.class_id
     JOIN sections sec ON sec.id = st.section_id
     WHERE ${where.join(' AND ')}
     ORDER BY st.class_id, st.section_id, st.roll_no, sub.code`,
    params
  );

  const studentMap = new Map();
  for (const r of rawRows) {
    if (!studentMap.has(r.student_id)) {
      studentMap.set(r.student_id, {
        student_id: r.student_id,
        full_name: r.full_name,
        admission_no: r.admission_no,
        roll_no: r.roll_no,
        class_id: r.class_id,
        class_name: r.class_name,
        section_id: r.section_id,
        section_name: r.section_name,
        subjects: [],
        totalObtained: 0,
        totalMax: 0,
        passedAll: true,
      });
    }
    const entry = studentMap.get(r.student_id);
    const obtained = Number(r.marks_obtained);
    const max = Number(r.max_marks);
    const pass = Number(r.pass_marks);
    const subPct = max > 0 ? (obtained / max) * 100 : 0;
    const isPass = obtained >= pass;
    if (!isPass) entry.passedAll = false;

    entry.totalObtained += obtained;
    entry.totalMax += max;
    entry.subjects.push({
      subject_id: r.subject_id,
      subject_code: r.subject_code,
      subject_name: r.subject_name,
      max_marks: max,
      pass_marks: pass,
      marks_obtained: obtained,
      percentage: Number(subPct.toFixed(2)),
      grade: calculateGrade(subPct),
      status: isPass ? 'PASS' : 'FAIL',
      remarks: r.remarks,
    });
  }

  const results = Array.from(studentMap.values()).map((s) => {
    const pct = s.totalMax > 0 ? Number(((s.totalObtained / s.totalMax) * 100).toFixed(2)) : 0;
    return {
      ...s,
      totalObtained: Number(s.totalObtained.toFixed(2)),
      totalMax: Number(s.totalMax.toFixed(2)),
      percentage: pct,
      grade: s.passedAll ? calculateGrade(pct) : 'F',
      result: s.passedAll ? 'PASS' : 'FAIL',
      rank: null,
    };
  });

  // Sort by percentage descending and assign rank per class
  results.sort((a, b) => b.percentage - a.percentage);
  const classRanks = new Map();
  for (const r of results) {
    const key = r.class_id;
    const state = classRanks.get(key) || { count: 0, lastPct: null, rank: 0 };
    state.count += 1;
    if (state.lastPct !== r.percentage) {
      state.rank = state.count;
      state.lastPct = r.percentage;
    }
    r.rank = r.result === 'PASS' ? state.rank : null;
    classRanks.set(key, state);
  }

  return { exam: exams[0], results };
}

async function getStudentExamResult(user, examId, studentId) {
  const student = await assertCanAccessStudent(user, studentId);
  const computed = await computeExamResults(examId, { classId: student.class_id });
  const record = computed.results.find((r) => Number(r.student_id) === Number(studentId));
  if (!record) {
    throw new ApiError(404, 'No marks published yet for this student in the selected exam');
  }
  return { exam: computed.exam, result: record };
}

async function buildReportCardPdfBuffer(user, examId, studentId) {
  const { exam, result } = await getStudentExamResult(user, examId, studentId);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header banner
    doc.rect(45, 40, 505, 62).fill('#1E40AF');
    doc.fillColor('#FFFFFF').fontSize(20).text('EDUTRACK ACADEMIC PORTAL', 60, 52);
    doc.fontSize(11).text('Official Student Examination Report Card', 60, 78);

    doc.fillColor('#111827').moveDown(2.5);
    doc.fontSize(14).text(exam.name, { align: 'center' });
    doc.fontSize(10).fillColor('#4B5563').text(`Exam Period: ${exam.start_date} to ${exam.end_date}`, { align: 'center' });
    doc.moveDown(1);

    // Student Details Box
    const infoTop = doc.y;
    doc.rect(45, infoTop, 505, 58).stroke('#CBD5E1');
    doc.fillColor('#111827').fontSize(10);
    doc.text(`Student Name: ${result.full_name}`, 58, infoTop + 12);
    doc.text(`Admission No: ${result.admission_no}`, 320, infoTop + 12);
    doc.text(`Class / Section: ${result.class_name} - ${result.section_name}`, 58, infoTop + 32);
    doc.text(`Roll No: ${result.roll_no}`, 320, infoTop + 32);

    doc.y = infoTop + 74;

    // Table Header
    const colX = [48, 115, 295, 355, 415, 465, 510];
    const headerY = doc.y;
    doc.rect(45, headerY, 505, 24).fill('#EFF6FF');
    doc.fillColor('#1E3A8A').fontSize(9);
    doc.text('Code', colX[0], headerY + 7);
    doc.text('Subject Name', colX[1], headerY + 7);
    doc.text('Max', colX[2], headerY + 7);
    doc.text('Pass', colX[3], headerY + 7);
    doc.text('Marks', colX[4], headerY + 7);
    doc.text('Grade', colX[5], headerY + 7);
    doc.text('Status', colX[6], headerY + 7);

    let rowY = headerY + 28;
    doc.fillColor('#111827').fontSize(9);
    for (const sub of result.subjects) {
      doc.text(sub.subject_code, colX[0], rowY);
      doc.text(sub.subject_name.slice(0, 32), colX[1], rowY);
      doc.text(String(sub.max_marks), colX[2], rowY);
      doc.text(String(sub.pass_marks), colX[3], rowY);
      doc.text(String(sub.marks_obtained), colX[4], rowY);
      doc.text(sub.grade, colX[5], rowY);
      doc.text(sub.status, colX[6], rowY);
      rowY += 22;
      doc.moveTo(45, rowY - 4).lineTo(550, rowY - 4).stroke('#E2E8F0');
    }

    // Summary Box
    const sumY = rowY + 14;
    doc.rect(45, sumY, 505, 50).fill('#F8FAFC').stroke('#CBD5E1');
    doc.fillColor('#111827').fontSize(10);
    doc.text(`Total Marks: ${result.totalObtained} / ${result.totalMax}`, 58, sumY + 10);
    doc.text(`Percentage: ${result.percentage}%`, 230, sumY + 10);
    doc.text(`Overall Grade: ${result.grade}`, 380, sumY + 10);
    doc.text(`Final Result: ${result.result}`, 58, sumY + 29);
    doc.text(`Class Rank: ${result.rank ? `#${result.rank}` : 'N/A'}`, 230, sumY + 29);

    doc.end();
  });
}

async function exportResultsCsv(examId, filters = {}) {
  const { results } = await computeExamResults(examId, filters);
  const rows = results.map((r) => ({
    admission_no: r.admission_no,
    roll_no: r.roll_no,
    full_name: r.full_name,
    class_name: r.class_name,
    section_name: r.section_name,
    total_obtained: r.totalObtained,
    total_max: r.totalMax,
    percentage: r.percentage,
    grade: r.grade,
    result: r.result,
    rank: r.rank || '-',
  }));

  const parser = new Parser({
    fields: ['admission_no', 'roll_no', 'full_name', 'class_name', 'section_name', 'total_obtained', 'total_max', 'percentage', 'grade', 'result', 'rank'],
  });
  return parser.parse(rows);
}

module.exports = {
  listExams,
  createExam,
  addExamSubject,
  getMarksSheet,
  enterMarks,
  computeExamResults,
  getStudentExamResult,
  buildReportCardPdfBuffer,
  exportResultsCsv,
};
