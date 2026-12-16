const bcrypt = require('bcrypt');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { logAudit } = require('./audit.service');
const { SALT_ROUNDS } = require('./auth.service');

const ALLOWED_SORT = {
  id: 'id',
  full_name: 'full_name',
  email: 'email',
  role: 'role',
  created_at: 'created_at',
};

async function listUsers(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(queryParams, ALLOWED_SORT, 'id');
  const where = [];
  const params = [];

  if (search) {
    where.push('(full_name LIKE ? OR email LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (queryParams.role) {
    where.push('role = ?');
    params.push(queryParams.role);
  }
  if (queryParams.isActive !== undefined && queryParams.isActive !== '') {
    where.push('is_active = ?');
    params.push(queryParams.isActive === 'true' || queryParams.isActive === '1' ? 1 : 0);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRows = await query(`SELECT COUNT(*) AS total FROM users ${whereClause}`, params);
  const total = countRows[0]?.total || 0;

  const rows = await query(
    `SELECT id, full_name, email, role, phone, is_active, last_login_at, created_at
     FROM users ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return {
    items: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })),
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function createUser(data, adminId, ipAddress) {
  const existing = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [data.email]);
  if (existing.length) {
    throw new ApiError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
  const result = await query(
    'INSERT INTO users (full_name, email, password_hash, role, phone, is_active) VALUES (?, ?, ?, ?, ?, 1)',
    [data.fullName, data.email, passwordHash, data.role, data.phone || null]
  );

  const created = await query(
    'SELECT id, full_name, email, role, phone, is_active, created_at FROM users WHERE id = ? LIMIT 1',
    [result.insertId]
  );

  await logAudit({
    userId: adminId,
    action: 'USER_CREATED',
    entityType: 'users',
    entityId: result.insertId,
    details: { email: data.email, role: data.role },
    ipAddress,
  });

  return created[0];
}

async function updateUserStatus(targetUserId, isActive, adminId, ipAddress) {
  if (Number(targetUserId) === Number(adminId) && !isActive) {
    throw new ApiError(400, 'You cannot deactivate your own admin account');
  }

  const rows = await query('SELECT id, email, is_active FROM users WHERE id = ? LIMIT 1', [targetUserId]);
  if (!rows.length) {
    throw new ApiError(404, 'User not found');
  }

  await query('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, targetUserId]);

  await logAudit({
    userId: adminId,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'users',
    entityId: targetUserId,
    details: { email: rows[0].email, isActive },
    ipAddress,
  });

  return { id: Number(targetUserId), is_active: Boolean(isActive) };
}

async function resetUserPassword(targetUserId, newPassword, adminId, ipAddress) {
  const rows = await query('SELECT id, email FROM users WHERE id = ? LIMIT 1', [targetUserId]);
  if (!rows.length) {
    throw new ApiError(404, 'User not found');
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, targetUserId]);

  await logAudit({
    userId: adminId,
    action: 'USER_PASSWORD_RESET',
    entityType: 'users',
    entityId: targetUserId,
    details: { email: rows[0].email },
    ipAddress,
  });

  return true;
}

module.exports = {
  listUsers,
  createUser,
  updateUserStatus,
  resetUserPassword,
};
