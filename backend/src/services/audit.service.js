const { query } = require('../config/db');
const logger = require('../config/logger');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

/**
 * Inserts an immutable audit log entry without blocking the primary operation on logging failure.
 */
async function logAudit({ userId = null, action, entityType, entityId = null, details = null, ipAddress = null }) {
  try {
    const serialized = details ? JSON.stringify(details) : null;
    await query(
      'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, action, entityType, entityId !== null ? String(entityId) : null, serialized, ipAddress]
    );
  } catch (err) {
    logger.error('Failed to record audit log', { action, entityType, error: err.message });
  }
}

const ALLOWED_SORT = {
  id: 'al.id',
  created_at: 'al.created_at',
  action: 'al.action',
  entity_type: 'al.entity_type',
};

async function listAuditLogs(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(queryParams, ALLOWED_SORT, 'created_at');
  const where = [];
  const params = [];

  if (search) {
    where.push('(al.action LIKE ? OR al.entity_type LIKE ? OR u.email LIKE ? OR u.full_name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (queryParams.action) {
    where.push('al.action = ?');
    params.push(queryParams.action);
  }
  if (queryParams.entityType) {
    where.push('al.entity_type = ?');
    params.push(queryParams.entityType);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRows = await query(
    `SELECT COUNT(*) AS total FROM audit_logs al LEFT JOIN users u ON u.id = al.user_id ${whereClause}`,
    params
  );
  const total = countRows[0]?.total || 0;

  const rows = await query(
    `SELECT al.id, al.user_id, u.full_name AS user_name, u.email AS user_email, u.role AS user_role,
            al.action, al.entity_type, al.entity_id, al.details, al.ip_address, al.created_at
     FROM audit_logs al
     LEFT JOIN users u ON u.id = al.user_id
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

module.exports = { logAudit, listAuditLogs };
