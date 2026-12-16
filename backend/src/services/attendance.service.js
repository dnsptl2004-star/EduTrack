const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./audit.service');
const {
  getTeacherByUserId,
  assertTeacherOwnsSection,
  assertCanAccessStudent,
} = require('./ownership.service');

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function diffDays(dateStrA, dateStrB) {
  const a = new Date(`${dateStrA}T00:00:00Z`);
  const b = new Date(`${dateStrB}T00:00:00Z`);
  return Math.floor((a - b) / (1000 * 60 * 60 * 24));
}

async function getSectionAttendanceSheet(user, sectionId, attendanceDate) {
  if (!sectionId || !attendanceDate) {
    throw new ApiError(400, 'sectionId and date are required');
  }

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    await assertTeacherOwnsSection(teacher.id, Number(sectionId));
  }

  const rows = await query(
    `SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
            a.status, a.remarks, a.attendance_date
     FROM students st
     JOIN users u ON u.id = st.user_id AND u.is_active = 1
     LEFT JOIN attendance a ON a.student_id = st.id AND a.attendance_date = ?
     WHERE st.section_id = ? AND st.is_active = 1
     ORDER BY st.roll_no ASC`,
    [attendanceDate, sectionId]
  );

  return rows;
}

async function bulkMarkAttendance(user, data, ipAddress) {
  const today = getTodayDateString();
  if (data.attendanceDate > today) {
    throw new ApiError(400, 'Attendance cannot be marked for future dates');
  }

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    await assertTeacherOwnsSection(teacher.id, data.sectionId);
    const ageDays = diffDays(today, data.attendanceDate);
    if (ageDays > 2) {
      throw new ApiError(403, 'Teachers can only mark or edit attendance within a 2-day window. Contact Admin.');
    }
  }

  const secCheck = await query(
    'SELECT id FROM sections WHERE id = ? AND class_id = ? AND is_active = 1 LIMIT 1',
    [data.sectionId, data.classId]
  );
  if (!secCheck.length) {
    throw new ApiError(400, 'Section does not belong to the specified class');
  }

  const count = await withTransaction(async (conn) => {
    for (const rec of data.records) {
      await conn.execute(
        `INSERT INTO attendance (student_id, class_id, section_id, attendance_date, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), marked_by = VALUES(marked_by)`,
        [rec.studentId, data.classId, data.sectionId, data.attendanceDate, rec.status, rec.remarks || null, user.id]
      );
    }
    return data.records.length;
  });

  await logAudit({
    userId: user.id,
    action: 'ATTENDANCE_BULK_MARKED',
    entityType: 'attendance',
    entityId: `section:${data.sectionId}`,
    details: { date: data.attendanceDate, count },
    ipAddress,
  });

  return { sectionId: data.sectionId, attendanceDate: data.attendanceDate, savedCount: count };
}

async function getStudentAttendance(user, studentId, month = null) {
  await assertCanAccessStudent(user, studentId);

  let sql = `
    SELECT id, attendance_date, status, remarks
    FROM attendance
    WHERE student_id = ?
  `;
  const params = [studentId];
  if (month) {
    sql += " AND DATE_FORMAT(attendance_date, '%Y-%m') = ?";
    params.push(month);
  }
  sql += ' ORDER BY attendance_date DESC';

  const records = await query(sql, params);

  // Overall percentage across all attendance records for this student
  const summaryRows = await query(
    `SELECT COUNT(*) AS total_days,
            SUM(CASE WHEN status IN ('present', 'late', 'excused') THEN 1 ELSE 0 END) AS attended_days,
            SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_days,
            SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
            SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_days,
            SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END) AS excused_days
     FROM attendance
     WHERE student_id = ?`,
    [studentId]
  );

  const s = summaryRows[0] || {};
  const totalDays = Number(s.total_days || 0);
  const attendedDays = Number(s.attended_days || 0);
  const percentage = totalDays > 0 ? Number(((attendedDays / totalDays) * 100).toFixed(2)) : 0;

  return {
    summary: {
      totalDays,
      attendedDays,
      presentDays: Number(s.present_days || 0),
      absentDays: Number(s.absent_days || 0),
      lateDays: Number(s.late_days || 0),
      excusedDays: Number(s.excused_days || 0),
      percentage,
    },
    records,
  };
}

async function getDefaulters(user, queryParams) {
  const threshold = Math.min(100, Math.max(1, Number(queryParams.threshold) || 75));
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

  return query(
    `SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
            c.name AS class_name, sec.name AS section_name,
            COUNT(a.id) AS total_days,
            SUM(CASE WHEN a.status IN ('present', 'late', 'excused') THEN 1 ELSE 0 END) AS attended_days,
            ROUND((SUM(CASE WHEN a.status IN ('present', 'late', 'excused') THEN 1 ELSE 0 END) / COUNT(a.id)) * 100, 2) AS percentage
     FROM students st
     JOIN users u ON u.id = st.user_id
     JOIN classes c ON c.id = st.class_id
     JOIN sections sec ON sec.id = st.section_id
     JOIN attendance a ON a.student_id = st.id
     WHERE ${where.join(' AND ')}
     GROUP BY st.id, u.full_name, st.admission_no, st.roll_no, c.name, sec.name
     HAVING COUNT(a.id) > 0 AND percentage < ?
     ORDER BY percentage ASC`,
    [...params, threshold]
  );
}

module.exports = {
  getSectionAttendanceSheet,
  bulkMarkAttendance,
  getStudentAttendance,
  getDefaulters,
};
