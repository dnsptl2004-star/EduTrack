const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');

async function getTeacherByUserId(userId) {
  const rows = await query('SELECT * FROM teachers WHERE user_id = ? AND is_active = 1 LIMIT 1', [userId]);
  if (!rows.length) {
    throw new ApiError(403, 'Active teacher profile not found for this account');
  }
  return rows[0];
}

async function getStudentByUserId(userId) {
  const rows = await query('SELECT * FROM students WHERE user_id = ? AND is_active = 1 LIMIT 1', [userId]);
  if (!rows.length) {
    throw new ApiError(403, 'Active student profile not found for this account');
  }
  return rows[0];
}

async function getGuardianByUserId(userId) {
  const rows = await query('SELECT * FROM guardians WHERE user_id = ? AND is_active = 1 LIMIT 1', [userId]);
  if (!rows.length) {
    throw new ApiError(403, 'Active parent/guardian profile not found for this account');
  }
  return rows[0];
}

/**
 * Ensures teacher is assigned to the given section (and optionally subject).
 */
async function assertTeacherOwnsSection(teacherId, sectionId, subjectId = null) {
  let sql = 'SELECT id FROM teacher_assignments WHERE teacher_id = ? AND section_id = ? AND is_active = 1';
  const params = [teacherId, sectionId];
  if (subjectId) {
    sql += ' AND subject_id = ?';
    params.push(subjectId);
  }
  sql += ' LIMIT 1';
  const rows = await query(sql, params);
  if (!rows.length) {
    throw new ApiError(403, 'You are not assigned to this class/section or subject');
  }
  return true;
}

/**
 * Ensures guardian is linked to the given student.
 */
async function assertParentOwnsStudent(guardianId, studentId) {
  const rows = await query(
    'SELECT id FROM student_guardian WHERE guardian_id = ? AND student_id = ? LIMIT 1',
    [guardianId, studentId]
  );
  if (!rows.length) {
    throw new ApiError(403, 'You do not have access to this student record');
  }
  return true;
}

/**
 * Enforces role-based ownership when accessing a specific student's data.
 */
async function assertCanAccessStudent(user, studentId) {
  const studentRows = await query('SELECT id, user_id, class_id, section_id FROM students WHERE id = ? AND is_active = 1 LIMIT 1', [studentId]);
  if (!studentRows.length) {
    throw new ApiError(404, 'Student not found');
  }
  const student = studentRows[0];

  if (user.role === 'admin') {
    return student;
  }
  if (user.role === 'student') {
    if (Number(student.user_id) !== Number(user.id)) {
      throw new ApiError(403, 'Students can only access their own records');
    }
    return student;
  }
  if (user.role === 'parent') {
    const guardian = await getGuardianByUserId(user.id);
    await assertParentOwnsStudent(guardian.id, student.id);
    return student;
  }
  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    await assertTeacherOwnsSection(teacher.id, student.section_id);
    return student;
  }

  throw new ApiError(403, 'Access denied');
}

module.exports = {
  getTeacherByUserId,
  getStudentByUserId,
  getGuardianByUserId,
  assertTeacherOwnsSection,
  assertParentOwnsStudent,
  assertCanAccessStudent,
};
