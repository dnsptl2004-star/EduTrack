const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./audit.service');

// --- Academic Sessions ---
async function listSessions() {
  return query(
    'SELECT id, name, start_date, end_date, is_current, is_active FROM academic_sessions WHERE is_active = 1 ORDER BY start_date DESC'
  );
}

async function createSession(data, adminId, ipAddress) {
  return withTransaction(async (conn) => {
    if (data.isCurrent) {
      await conn.execute('UPDATE academic_sessions SET is_current = 0');
    }
    const [result] = await conn.execute(
      'INSERT INTO academic_sessions (name, start_date, end_date, is_current, is_active) VALUES (?, ?, ?, ?, 1)',
      [data.name, data.startDate, data.endDate, data.isCurrent ? 1 : 0]
    );
    await logAudit({
      userId: adminId,
      action: 'SESSION_CREATED',
      entityType: 'academic_sessions',
      entityId: result.insertId,
      details: { name: data.name },
      ipAddress,
    });
    const [rows] = await conn.execute('SELECT * FROM academic_sessions WHERE id = ?', [result.insertId]);
    return rows[0];
  });
}

async function setCurrentSession(sessionId, adminId, ipAddress) {
  return withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id FROM academic_sessions WHERE id = ? AND is_active = 1', [sessionId]);
    if (!existing.length) {
      throw new ApiError(404, 'Academic session not found');
    }
    await conn.execute('UPDATE academic_sessions SET is_current = 0');
    await conn.execute('UPDATE academic_sessions SET is_current = 1 WHERE id = ?', [sessionId]);
    await logAudit({
      userId: adminId,
      action: 'SESSION_SET_CURRENT',
      entityType: 'academic_sessions',
      entityId: sessionId,
      ipAddress,
    });
    return { id: Number(sessionId), is_current: true };
  });
}

// --- Classes ---
async function listClasses(sessionId = null) {
  let sql = `
    SELECT c.id, c.session_id, s.name AS session_name, c.name, c.code, c.is_active,
           (SELECT COUNT(*) FROM sections sec WHERE sec.class_id = c.id AND sec.is_active = 1) AS section_count,
           (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id AND st.is_active = 1) AS student_count
    FROM classes c
    JOIN academic_sessions s ON s.id = c.session_id
    WHERE c.is_active = 1
  `;
  const params = [];
  if (sessionId) {
    sql += ' AND c.session_id = ?';
    params.push(sessionId);
  }
  sql += ' ORDER BY c.id ASC';
  return query(sql, params);
}

async function createClass(data, adminId, ipAddress) {
  const result = await query(
    'INSERT INTO classes (session_id, name, code, is_active) VALUES (?, ?, ?, 1)',
    [data.sessionId, data.name, data.code]
  );
  await logAudit({
    userId: adminId,
    action: 'CLASS_CREATED',
    entityType: 'classes',
    entityId: result.insertId,
    details: { name: data.name, code: data.code },
    ipAddress,
  });
  const rows = await query('SELECT * FROM classes WHERE id = ?', [result.insertId]);
  return rows[0];
}

async function updateClass(id, data, adminId, ipAddress) {
  const existing = await query('SELECT id FROM classes WHERE id = ? AND is_active = 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Class not found');
  await query('UPDATE classes SET name = ?, code = ? WHERE id = ?', [data.name, data.code, id]);
  await logAudit({ userId: adminId, action: 'CLASS_UPDATED', entityType: 'classes', entityId: id, ipAddress });
  const rows = await query('SELECT * FROM classes WHERE id = ?', [id]);
  return rows[0];
}

async function deleteClass(id, adminId, ipAddress) {
  const existing = await query('SELECT id FROM classes WHERE id = ? AND is_active = 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Class not found');
  await query('UPDATE classes SET is_active = 0 WHERE id = ?', [id]);
  await logAudit({ userId: adminId, action: 'CLASS_DELETED', entityType: 'classes', entityId: id, ipAddress });
  return true;
}

// --- Sections ---
async function listSections(classId = null) {
  let sql = `
    SELECT sec.id, sec.class_id, c.name AS class_name, c.code AS class_code, sec.name, sec.capacity, sec.is_active
    FROM sections sec
    JOIN classes c ON c.id = sec.class_id AND c.is_active = 1
    WHERE sec.is_active = 1
  `;
  const params = [];
  if (classId) {
    sql += ' AND sec.class_id = ?';
    params.push(classId);
  }
  sql += ' ORDER BY sec.class_id ASC, sec.name ASC';
  return query(sql, params);
}

async function createSection(data, adminId, ipAddress) {
  const cls = await query('SELECT id FROM classes WHERE id = ? AND is_active = 1', [data.classId]);
  if (!cls.length) throw new ApiError(404, 'Class not found');

  const result = await query(
    'INSERT INTO sections (class_id, name, capacity, is_active) VALUES (?, ?, ?, 1)',
    [data.classId, data.name, data.capacity]
  );
  await logAudit({
    userId: adminId,
    action: 'SECTION_CREATED',
    entityType: 'sections',
    entityId: result.insertId,
    details: { classId: data.classId, name: data.name },
    ipAddress,
  });
  const rows = await query('SELECT * FROM sections WHERE id = ?', [result.insertId]);
  return rows[0];
}

async function deleteSection(id, adminId, ipAddress) {
  const existing = await query('SELECT id FROM sections WHERE id = ? AND is_active = 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Section not found');
  await query('UPDATE sections SET is_active = 0 WHERE id = ?', [id]);
  await logAudit({ userId: adminId, action: 'SECTION_DELETED', entityType: 'sections', entityId: id, ipAddress });
  return true;
}

// --- Subjects ---
async function listSubjects() {
  return query('SELECT id, code, name, credits, is_active FROM subjects WHERE is_active = 1 ORDER BY code ASC');
}

async function createSubject(data, adminId, ipAddress) {
  const result = await query(
    'INSERT INTO subjects (code, name, credits, is_active) VALUES (?, ?, ?, 1)',
    [data.code, data.name, data.credits]
  );
  await logAudit({
    userId: adminId,
    action: 'SUBJECT_CREATED',
    entityType: 'subjects',
    entityId: result.insertId,
    details: { code: data.code, name: data.name },
    ipAddress,
  });
  const rows = await query('SELECT * FROM subjects WHERE id = ?', [result.insertId]);
  return rows[0];
}

async function updateSubject(id, data, adminId, ipAddress) {
  const existing = await query('SELECT id FROM subjects WHERE id = ? AND is_active = 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Subject not found');
  await query('UPDATE subjects SET code = ?, name = ?, credits = ? WHERE id = ?', [data.code, data.name, data.credits, id]);
  await logAudit({ userId: adminId, action: 'SUBJECT_UPDATED', entityType: 'subjects', entityId: id, ipAddress });
  const rows = await query('SELECT * FROM subjects WHERE id = ?', [id]);
  return rows[0];
}

async function deleteSubject(id, adminId, ipAddress) {
  const existing = await query('SELECT id FROM subjects WHERE id = ? AND is_active = 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Subject not found');
  await query('UPDATE subjects SET is_active = 0 WHERE id = ?', [id]);
  await logAudit({ userId: adminId, action: 'SUBJECT_DELETED', entityType: 'subjects', entityId: id, ipAddress });
  return true;
}

// --- Class-Subjects ---
async function listClassSubjects(classId = null) {
  let sql = `
    SELECT cs.id, cs.class_id, c.name AS class_name, cs.subject_id, sub.code AS subject_code, sub.name AS subject_name, sub.credits
    FROM class_subjects cs
    JOIN classes c ON c.id = cs.class_id AND c.is_active = 1
    JOIN subjects sub ON sub.id = cs.subject_id AND sub.is_active = 1
    WHERE cs.is_active = 1
  `;
  const params = [];
  if (classId) {
    sql += ' AND cs.class_id = ?';
    params.push(classId);
  }
  sql += ' ORDER BY cs.class_id ASC, sub.code ASC';
  return query(sql, params);
}

async function assignClassSubject(data, adminId, ipAddress) {
  const result = await query(
    `INSERT INTO class_subjects (class_id, subject_id, is_active) VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE is_active = 1`,
    [data.classId, data.subjectId]
  );
  await logAudit({
    userId: adminId,
    action: 'CLASS_SUBJECT_ASSIGNED',
    entityType: 'class_subjects',
    entityId: result.insertId || `${data.classId}:${data.subjectId}`,
    details: data,
    ipAddress,
  });
  return { classId: data.classId, subjectId: data.subjectId };
}

async function removeClassSubject(id, adminId, ipAddress) {
  const existing = await query('SELECT id FROM class_subjects WHERE id = ? AND is_active = 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Class-subject mapping not found');
  await query('UPDATE class_subjects SET is_active = 0 WHERE id = ?', [id]);
  await logAudit({ userId: adminId, action: 'CLASS_SUBJECT_REMOVED', entityType: 'class_subjects', entityId: id, ipAddress });
  return true;
}

module.exports = {
  listSessions,
  createSession,
  setCurrentSession,
  listClasses,
  createClass,
  updateClass,
  deleteClass,
  listSections,
  createSection,
  deleteSection,
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  listClassSubjects,
  assignClassSubject,
  removeClassSubject,
};
