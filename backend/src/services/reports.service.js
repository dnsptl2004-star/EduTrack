const PDFDocument = require('pdfkit');
const { Parser } = require('json2csv');
const { query } = require('../config/db');
const attendanceService = require('./attendance.service');
const examsService = require('./exams.service');
const { getTeacherByUserId } = require('./ownership.service');

async function getAttendanceReport(user, queryParams) {
  const where = ['st.is_active = 1', 'u.is_active = 1'];
  const params = [];

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    where.push('st.section_id IN (SELECT DISTINCT section_id FROM teacher_assignments WHERE teacher_id = ? AND is_active = 1)');
    params.push(teacher.id);
  }
  if (queryParams.classId) {
    where.push('st.class_id = ?');
    params.push(Number(queryParams.classId));
  }
  if (queryParams.sectionId) {
    where.push('st.section_id = ?');
    params.push(Number(queryParams.sectionId));
  }
  if (queryParams.month) {
    where.push("DATE_FORMAT(a.attendance_date, '%Y-%m') = ?");
    params.push(queryParams.month);
  }

  return query(
    `SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
            c.name AS class_name, sec.name AS section_name,
            COUNT(a.id) AS total_days,
            SUM(CASE WHEN a.status IN ('present','late','excused') THEN 1 ELSE 0 END) AS attended_days,
            SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
            COALESCE(ROUND((SUM(CASE WHEN a.status IN ('present','late','excused') THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0)) * 100, 2), 0) AS percentage
     FROM students st
     JOIN users u ON u.id = st.user_id
     JOIN classes c ON c.id = st.class_id
     JOIN sections sec ON sec.id = st.section_id
     LEFT JOIN attendance a ON a.student_id = st.id
     WHERE ${where.join(' AND ')}
     GROUP BY st.id, u.full_name, st.admission_no, st.roll_no, c.name, sec.name
     ORDER BY c.name, sec.name, st.roll_no`,
    params
  );
}

async function getDefaultersReport(user, queryParams) {
  return attendanceService.getDefaulters(user, queryParams);
}

async function getResultsReport(queryParams) {
  const examId = Number(queryParams.examId) || 1;
  const computed = await examsService.computeExamResults(examId, queryParams);
  return computed.results.map((r) => ({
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
}

function toCsv(rows) {
  if (!rows.length) return '';
  const parser = new Parser({ fields: Object.keys(rows[0]) });
  return parser.parse(rows);
}

function toTablePdfBuffer(title, columns, rows) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).fillColor('#1E3A8A').text(`EduTrack — ${title}`);
    doc.fontSize(9).fillColor('#64748B').text(`Generated on: ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`);
    doc.moveDown(1);

    const startX = 40;
    const colWidth = Math.floor(760 / columns.length);
    let y = doc.y;

    doc.rect(startX, y, 760, 22).fill('#EFF6FF');
    doc.fillColor('#1E3A8A').fontSize(8.5);
    columns.forEach((col, i) => {
      doc.text(col.label, startX + i * colWidth + 4, y + 6, { width: colWidth - 8, ellipsis: true });
    });

    y += 26;
    doc.fillColor('#111827').fontSize(8.5);

    for (const row of rows) {
      if (y > 530) {
        doc.addPage();
        y = 45;
      }
      columns.forEach((col, i) => {
        const val = row[col.key] !== null && row[col.key] !== undefined ? String(row[col.key]) : '-';
        doc.text(val, startX + i * colWidth + 4, y, { width: colWidth - 8, ellipsis: true });
      });
      y += 18;
      doc.moveTo(startX, y - 3).lineTo(startX + 760, y - 3).stroke('#E2E8F0');
    }

    doc.end();
  });
}

module.exports = {
  getAttendanceReport,
  getDefaultersReport,
  getResultsReport,
  toCsv,
  toTablePdfBuffer,
};
