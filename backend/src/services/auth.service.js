const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./audit.service');

const SALT_ROUNDS = 10;

async function login(email, password, ipAddress) {
  const users = await query(
    'SELECT id, full_name, email, password_hash, role, phone, is_active FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (!users.length) {
    await logAudit({
      userId: null,
      action: 'LOGIN_FAILED',
      entityType: 'auth',
      entityId: email,
      details: { reason: 'Email not found' },
      ipAddress,
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  const user = users[0];
  if (!user.is_active) {
    await logAudit({
      userId: user.id,
      action: 'LOGIN_FAILED',
      entityType: 'auth',
      entityId: user.id,
      details: { reason: 'Account deactivated' },
      ipAddress,
    });
    throw new ApiError(403, 'Account is deactivated. Contact administrator.');
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    await logAudit({
      userId: user.id,
      action: 'LOGIN_FAILED',
      entityType: 'auth',
      entityId: user.id,
      details: { reason: 'Wrong password' },
      ipAddress,
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

  const token = jwt.sign(
    { userId: user.id, role: user.role },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  const safeUser = {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    is_active: Boolean(user.is_active),
  };

  return { token, user: safeUser };
}

async function getMe(user) {
  const profile = { ...user, is_active: Boolean(user.is_active) };

  if (user.role === 'teacher') {
    const rows = await query(
      'SELECT id, employee_code, department, qualification, joining_date FROM teachers WHERE user_id = ? AND is_active = 1 LIMIT 1',
      [user.id]
    );
    profile.teacher = rows[0] || null;
  } else if (user.role === 'student') {
    const rows = await query(
      `SELECT s.id, s.admission_no, s.roll_no, s.class_id, s.section_id, s.date_of_birth, s.gender,
              c.name AS class_name, sec.name AS section_name
       FROM students s
       JOIN classes c ON c.id = s.class_id
       JOIN sections sec ON sec.id = s.section_id
       WHERE s.user_id = ? AND s.is_active = 1 LIMIT 1`,
      [user.id]
    );
    profile.student = rows[0] || null;
  } else if (user.role === 'parent') {
    const guardians = await query(
      'SELECT id, occupation, address FROM guardians WHERE user_id = ? AND is_active = 1 LIMIT 1',
      [user.id]
    );
    profile.guardian = guardians[0] || null;
    if (guardians[0]) {
      profile.children = await query(
        `SELECT s.id AS student_id, u.full_name, s.admission_no, s.roll_no,
                s.class_id, s.section_id, c.name AS class_name, sec.name AS section_name,
                sg.relationship
         FROM student_guardian sg
         JOIN students s ON s.id = sg.student_id AND s.is_active = 1
         JOIN users u ON u.id = s.user_id AND u.is_active = 1
         JOIN classes c ON c.id = s.class_id
         JOIN sections sec ON sec.id = s.section_id
         WHERE sg.guardian_id = ?
         ORDER BY s.id ASC`,
        [guardians[0].id]
      );
    } else {
      profile.children = [];
    }
  }

  return profile;
}

async function changePassword(userId, currentPassword, newPassword, ipAddress) {
  const rows = await query('SELECT id, password_hash FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!rows.length) {
    throw new ApiError(404, 'User not found');
  }

  const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!valid) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);

  await logAudit({
    userId,
    action: 'PASSWORD_CHANGED',
    entityType: 'users',
    entityId: userId,
    details: { selfService: true },
    ipAddress,
  });

  return true;
}

module.exports = { login, getMe, changePassword, SALT_ROUNDS };
