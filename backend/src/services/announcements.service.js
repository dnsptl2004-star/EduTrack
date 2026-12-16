const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./audit.service');
const { getStudentByUserId, getGuardianByUserId } = require('./ownership.service');

async function listAnnouncements(user, queryParams = {}) {
  const where = ['a.is_active = 1'];
  const params = [];

  if (user.role !== 'admin' || queryParams.includeExpired !== 'true') {
    where.push('(a.expires_at IS NULL OR a.expires_at >= NOW())');
  }

  if (user.role === 'teacher') {
    where.push("(a.target_type = 'all' OR (a.target_type = 'role' AND a.target_role = 'teacher'))");
  } else if (user.role === 'student') {
    const student = await getStudentByUserId(user.id);
    where.push(
      "(a.target_type = 'all' OR (a.target_type = 'role' AND a.target_role = 'student') OR (a.target_type = 'class' AND a.target_class_id = ?))"
    );
    params.push(student.class_id);
  } else if (user.role === 'parent') {
    const guardian = await getGuardianByUserId(user.id);
    where.push(
      `(a.target_type = 'all'
        OR (a.target_type = 'role' AND a.target_role = 'parent')
        OR (a.target_type = 'class' AND a.target_class_id IN (
            SELECT s.class_id FROM student_guardian sg JOIN students s ON s.id = sg.student_id WHERE sg.guardian_id = ?
        )))`
    );
    params.push(guardian.id);
  }

  return query(
    `SELECT a.*, u.full_name AS created_by_name, c.name AS target_class_name
     FROM announcements a
     JOIN users u ON u.id = a.created_by
     LEFT JOIN classes c ON c.id = a.target_class_id
     WHERE ${where.join(' AND ')}
     ORDER BY a.created_at DESC`,
    params
  );
}

async function createAnnouncement(data, adminId, ipAddress) {
  const expiresAt = data.expiresAt
    ? new Date(data.expiresAt).toISOString().slice(0, 19).replace('T', ' ')
    : null;

  const result = await query(
    `INSERT INTO announcements (title, content, target_type, target_role, target_class_id, expires_at, created_by, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      data.title,
      data.content,
      data.targetType,
      data.targetType === 'role' ? data.targetRole : null,
      data.targetType === 'class' ? data.targetClassId : null,
      expiresAt,
      adminId,
    ]
  );

  await logAudit({
    userId: adminId,
    action: 'ANNOUNCEMENT_CREATED',
    entityType: 'announcements',
    entityId: result.insertId,
    details: { title: data.title, targetType: data.targetType },
    ipAddress,
  });

  const rows = await query('SELECT * FROM announcements WHERE id = ? LIMIT 1', [result.insertId]);
  return rows[0];
}

async function deleteAnnouncement(id, adminId, ipAddress) {
  const existing = await query('SELECT id FROM announcements WHERE id = ? AND is_active = 1 LIMIT 1', [id]);
  if (!existing.length) throw new ApiError(404, 'Announcement not found');
  await query('UPDATE announcements SET is_active = 0 WHERE id = ?', [id]);
  await logAudit({
    userId: adminId,
    action: 'ANNOUNCEMENT_DELETED',
    entityType: 'announcements',
    entityId: id,
    ipAddress,
  });
  return true;
}

module.exports = {
  listAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
};
