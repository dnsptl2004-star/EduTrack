const bcrypt = require('bcrypt');
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { logAudit } = require('./audit.service');
const { SALT_ROUNDS } = require('./auth.service');
const { getTeacherByUserId } = require('./ownership.service');

const ALLOWED_SORT = {
  id: 't.id',
  full_name: 'u.full_name',
  employee_code: 't.employee_code',
  department: 't.department',
};

async function listTeachers(user, queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(queryParams, ALLOWED_SORT, 'id');
  const where = ['t.is_active = 1', 'u.is_active = 1'];
  const params = [];

  if (user.role === 'teacher') {
    where.push('t.user_id = ?');
    params.push(user.id);
  }
  if (search) {
    where.push('(u.full_name LIKE ? OR u.email LIKE ? OR t.employee_code LIKE ? OR t.department LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereClause = `WHERE ${where.join(' AND ')}`;
  const countRows = await query(
    `SELECT COUNT(*) AS total FROM teachers t JOIN users u ON u.id = t.user_id ${whereClause}`,
    params
  );
  const total = countRows[0]?.total || 0;

  const rows = await query(
    `SELECT t.id, t.user_id, u.full_name, u.email, u.phone, t.employee_code, t.department, t.qualification, t.joining_date,
            (SELECT COUNT(*) FROM teacher_assignments ta WHERE ta.teacher_id = t.id AND ta.is_active = 1) AS assignment_count,
            (SELECT COUNT(*) FROM timetable tt WHERE tt.teacher_id = t.id AND tt.is_active = 1) AS weekly_periods
     FROM teachers t
     JOIN users u ON u.id = t.user_id
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function createTeacher(data, adminId, ipAddress) {
  const teacherId = await withTransaction(async (conn) => {
    const hash = await bcrypt.hash(data.password || 'Demo@123', SALT_ROUNDS);
    const [uRes] = await conn.execute(
      'INSERT INTO users (full_name, email, password_hash, role, phone, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [data.fullName, data.email, hash, 'teacher', data.phone || null]
    );
    const [tRes] = await conn.execute(
      'INSERT INTO teachers (user_id, employee_code, department, qualification, joining_date, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [uRes.insertId, data.employeeCode, data.department, data.qualification, data.joiningDate]
    );
    return tRes.insertId;
  });

  await logAudit({
    userId: adminId,
    action: 'TEACHER_CREATED',
    entityType: 'teachers',
    entityId: teacherId,
    details: { employeeCode: data.employeeCode, email: data.email },
    ipAddress,
  });

  const rows = await query(
    `SELECT t.id, t.user_id, u.full_name, u.email, u.phone, t.employee_code, t.department, t.qualification, t.joining_date
     FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.id = ? LIMIT 1`,
    [teacherId]
  );
  return rows[0];
}

async function updateTeacher(teacherId, data, adminId, ipAddress) {
  await withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id, user_id FROM teachers WHERE id = ? AND is_active = 1 LIMIT 1', [teacherId]);
    if (!existing.length) throw new ApiError(404, 'Teacher not found');

    await conn.execute('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
      data.fullName,
      data.phone || null,
      existing[0].user_id,
    ]);
    await conn.execute('UPDATE teachers SET department = ?, qualification = ? WHERE id = ?', [
      data.department,
      data.qualification,
      teacherId,
    ]);
  });

  await logAudit({
    userId: adminId,
    action: 'TEACHER_UPDATED',
    entityType: 'teachers',
    entityId: teacherId,
    ipAddress,
  });

  const rows = await query(
    `SELECT t.id, t.user_id, u.full_name, u.email, u.phone, t.employee_code, t.department, t.qualification, t.joining_date
     FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.id = ? LIMIT 1`,
    [teacherId]
  );
  return rows[0];
}

async function softDeleteTeacher(teacherId, adminId, ipAddress) {
  await withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id, user_id FROM teachers WHERE id = ? AND is_active = 1 LIMIT 1', [teacherId]);
    if (!existing.length) throw new ApiError(404, 'Teacher not found');
    await conn.execute('UPDATE teachers SET is_active = 0 WHERE id = ?', [teacherId]);
    await conn.execute('UPDATE users SET is_active = 0 WHERE id = ?', [existing[0].user_id]);
  });

  await logAudit({
    userId: adminId,
    action: 'TEACHER_DELETED',
    entityType: 'teachers',
    entityId: teacherId,
    ipAddress,
  });

  return true;
}

async function getTeacherWorkload(user, teacherId) {
  if (user.role === 'teacher') {
    const own = await getTeacherByUserId(user.id);
    if (Number(own.id) !== Number(teacherId)) {
      throw new ApiError(403, 'Teachers can only view their own workload');
    }
  }

  const teachers = await query(
    `SELECT t.id, u.full_name, u.email, t.employee_code, t.department, t.qualification
     FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.id = ? AND t.is_active = 1 LIMIT 1`,
    [teacherId]
  );
  if (!teachers.length) throw new ApiError(404, 'Teacher not found');

  const assignments = await query(
    `SELECT ta.id, ta.class_id, c.name AS class_name, ta.section_id, sec.name AS section_name,
            ta.subject_id, sub.code AS subject_code, sub.name AS subject_name
     FROM teacher_assignments ta
     JOIN classes c ON c.id = ta.class_id
     JOIN sections sec ON sec.id = ta.section_id
     JOIN subjects sub ON sub.id = ta.subject_id
     WHERE ta.teacher_id = ? AND ta.is_active = 1
     ORDER BY c.id, sec.name, sub.code`,
    [teacherId]
  );

  const ttRows = await query(
    'SELECT COUNT(*) AS weekly_periods FROM timetable WHERE teacher_id = ? AND is_active = 1',
    [teacherId]
  );

  return {
    teacher: teachers[0],
    totalAssignedSubjects: assignments.length,
    weeklyPeriods: Number(ttRows[0]?.weekly_periods || 0),
    assignments,
  };
}

async function listTeacherAssignments(user, queryParams) {
  const where = ['ta.is_active = 1'];
  const params = [];

  if (user.role === 'teacher') {
    const own = await getTeacherByUserId(user.id);
    where.push('ta.teacher_id = ?');
    params.push(own.id);
  } else if (queryParams.teacherId) {
    where.push('ta.teacher_id = ?');
    params.push(Number(queryParams.teacherId));
  }

  if (queryParams.classId) {
    where.push('ta.class_id = ?');
    params.push(Number(queryParams.classId));
  }
  if (queryParams.sectionId) {
    where.push('ta.section_id = ?');
    params.push(Number(queryParams.sectionId));
  }

  return query(
    `SELECT ta.id, ta.teacher_id, u.full_name AS teacher_name, t.employee_code,
            ta.class_id, c.name AS class_name, ta.section_id, sec.name AS section_name,
            ta.subject_id, sub.code AS subject_code, sub.name AS subject_name,
            (SELECT COUNT(*) FROM students st WHERE st.section_id = ta.section_id AND st.is_active = 1) AS student_count
     FROM teacher_assignments ta
     JOIN teachers t ON t.id = ta.teacher_id AND t.is_active = 1
     JOIN users u ON u.id = t.user_id
     JOIN classes c ON c.id = ta.class_id
     JOIN sections sec ON sec.id = ta.section_id
     JOIN subjects sub ON sub.id = ta.subject_id
     WHERE ${where.join(' AND ')}
     ORDER BY c.id, sec.name, sub.code`,
    params
  );
}

async function assignTeacher(data, adminId, ipAddress) {
  const sec = await query(
    'SELECT id FROM sections WHERE id = ? AND class_id = ? AND is_active = 1 LIMIT 1',
    [data.sectionId, data.classId]
  );
  if (!sec.length) {
    throw new ApiError(400, 'Section does not belong to the specified class');
  }

  const teacher = await query('SELECT id FROM teachers WHERE id = ? AND is_active = 1 LIMIT 1', [data.teacherId]);
  if (!teacher.length) {
    throw new ApiError(404, 'Teacher not found');
  }

  await query(
    `INSERT INTO teacher_assignments (teacher_id, class_id, section_id, subject_id, is_active)
     VALUES (?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE teacher_id = VALUES(teacher_id), is_active = 1`,
    [data.teacherId, data.classId, data.sectionId, data.subjectId]
  );

  await logAudit({
    userId: adminId,
    action: 'TEACHER_ASSIGNED',
    entityType: 'teacher_assignments',
    details: data,
    ipAddress,
  });

  return data;
}

async function removeTeacherAssignment(id, adminId, ipAddress) {
  const existing = await query('SELECT id FROM teacher_assignments WHERE id = ? AND is_active = 1 LIMIT 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Teacher assignment not found');
  await query('UPDATE teacher_assignments SET is_active = 0 WHERE id = ?', [id]);
  await logAudit({
    userId: adminId,
    action: 'TEACHER_ASSIGNMENT_REMOVED',
    entityType: 'teacher_assignments',
    entityId: id,
    ipAddress,
  });
  return true;
}

module.exports = {
  listTeachers,
  createTeacher,
  updateTeacher,
  softDeleteTeacher,
  getTeacherWorkload,
  listTeacherAssignments,
  assignTeacher,
  removeTeacherAssignment,
};
