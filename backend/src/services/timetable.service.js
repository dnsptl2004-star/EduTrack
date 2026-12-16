const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./audit.service');
const {
  getTeacherByUserId,
  getStudentByUserId,
  getGuardianByUserId,
  assertParentOwnsStudent,
} = require('./ownership.service');

async function getTimetable(user, queryParams) {
  const where = ['tt.is_active = 1'];
  const params = [];

  if (user.role === 'student') {
    const student = await getStudentByUserId(user.id);
    where.push('tt.section_id = ?');
    params.push(student.section_id);
  } else if (user.role === 'parent') {
    const guardian = await getGuardianByUserId(user.id);
    if (queryParams.studentId) {
      await assertParentOwnsStudent(guardian.id, Number(queryParams.studentId));
      const stRows = await query('SELECT section_id FROM students WHERE id = ? LIMIT 1', [queryParams.studentId]);
      where.push('tt.section_id = ?');
      params.push(stRows[0].section_id);
    } else {
      where.push(
        'tt.section_id IN (SELECT s.section_id FROM student_guardian sg JOIN students s ON s.id = sg.student_id WHERE sg.guardian_id = ?)'
      );
      params.push(guardian.id);
    }
  } else if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    if (queryParams.sectionId) {
      where.push('tt.section_id = ?');
      params.push(Number(queryParams.sectionId));
    } else {
      where.push('tt.teacher_id = ?');
      params.push(teacher.id);
    }
  } else {
    if (queryParams.classId) {
      where.push('tt.class_id = ?');
      params.push(Number(queryParams.classId));
    }
    if (queryParams.sectionId) {
      where.push('tt.section_id = ?');
      params.push(Number(queryParams.sectionId));
    }
    if (queryParams.teacherId) {
      where.push('tt.teacher_id = ?');
      params.push(Number(queryParams.teacherId));
    }
  }

  return query(
    `SELECT tt.id, tt.class_id, c.name AS class_name, tt.section_id, sec.name AS section_name,
            tt.subject_id, sub.code AS subject_code, sub.name AS subject_name,
            tt.teacher_id, u.full_name AS teacher_name,
            tt.day_of_week, tt.period_number, tt.start_time, tt.end_time, tt.room_no
     FROM timetable tt
     JOIN classes c ON c.id = tt.class_id
     JOIN sections sec ON sec.id = tt.section_id
     JOIN subjects sub ON sub.id = tt.subject_id
     JOIN teachers t ON t.id = tt.teacher_id
     JOIN users u ON u.id = t.user_id
     WHERE ${where.join(' AND ')}
     ORDER BY FIELD(tt.day_of_week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'), tt.period_number ASC`,
    params
  );
}

async function createTimetableSlot(data, adminId, ipAddress) {
  if (data.endTime <= data.startTime) {
    throw new ApiError(400, 'End time must be after start time');
  }

  // Clash check 1: Section already occupied on same day + period
  const sectionClash = await query(
    'SELECT id FROM timetable WHERE section_id = ? AND day_of_week = ? AND period_number = ? AND is_active = 1 LIMIT 1',
    [data.sectionId, data.dayOfWeek, data.periodNumber]
  );
  if (sectionClash.length) {
    throw new ApiError(409, 'Timetable clash: this class section already has a lecture in this period');
  }

  // Clash check 2: Teacher already booked on same day + period
  const teacherClash = await query(
    'SELECT id, section_id FROM timetable WHERE teacher_id = ? AND day_of_week = ? AND period_number = ? AND is_active = 1 LIMIT 1',
    [data.teacherId, data.dayOfWeek, data.periodNumber]
  );
  if (teacherClash.length) {
    throw new ApiError(409, 'Timetable clash: teacher is already assigned to another class in this period');
  }

  const result = await query(
    `INSERT INTO timetable (class_id, section_id, subject_id, teacher_id, day_of_week, period_number, start_time, end_time, room_no, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      data.classId,
      data.sectionId,
      data.subjectId,
      data.teacherId,
      data.dayOfWeek,
      data.periodNumber,
      data.startTime,
      data.endTime,
      data.roomNo || null,
    ]
  );

  await logAudit({
    userId: adminId,
    action: 'TIMETABLE_SLOT_CREATED',
    entityType: 'timetable',
    entityId: result.insertId,
    details: data,
    ipAddress,
  });

  const rows = await query('SELECT * FROM timetable WHERE id = ? LIMIT 1', [result.insertId]);
  return rows[0];
}

async function deleteTimetableSlot(id, adminId, ipAddress) {
  const existing = await query('SELECT id FROM timetable WHERE id = ? AND is_active = 1 LIMIT 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Timetable slot not found');
  await query('DELETE FROM timetable WHERE id = ?', [id]);
  await logAudit({
    userId: adminId,
    action: 'TIMETABLE_SLOT_DELETED',
    entityType: 'timetable',
    entityId: id,
    ipAddress,
  });
  return true;
}

module.exports = {
  getTimetable,
  createTimetableSlot,
  deleteTimetableSlot,
};
