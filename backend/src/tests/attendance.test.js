const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../config/db', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
  testConnection: jest.fn().mockResolvedValue(true),
  closePool: jest.fn().mockResolvedValue(undefined),
  pool: { getConnection: jest.fn(), end: jest.fn() },
}));

const db = require('../config/db');
const env = require('../config/env');
const app = require('../app');

function makeToken(userId, role) {
  return jwt.sign({ userId, role }, env.jwt.secret, { expiresIn: '1h' });
}

function isoDaysAgo(daysAgo) {
  const d = new Date(Date.now() - daysAgo * 86400000);
  return d.toISOString().slice(0, 10);
}

describe('P6: Attendance Rules, Ownership, 2-Day Window & Defaulters', () => {
  test('POST /api/attendance/bulk rejects future dates with 400', async () => {
    const token = makeToken(2, 'teacher');
    const futureDate = isoDaysAgo(-5);
    db.query.mockResolvedValueOnce([{ id: 2, full_name: 'T1', role: 'teacher', is_active: 1 }]);

    const res = await request(app)
      .post('/api/attendance/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({
        classId: 1,
        sectionId: 1,
        attendanceDate: futureDate,
        records: [{ studentId: 1, status: 'present' }],
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/future/i);
  });

  test('POST /api/attendance/bulk rejects teacher edits older than 2 days (403)', async () => {
    const token = makeToken(2, 'teacher');
    const oldDate = isoDaysAgo(5);
    db.query
      .mockResolvedValueOnce([{ id: 2, full_name: 'T1', role: 'teacher', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, user_id: 2 }]) // teacher profile
      .mockResolvedValueOnce([{ id: 10 }]); // teacher owns section 1

    const res = await request(app)
      .post('/api/attendance/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({
        classId: 1,
        sectionId: 1,
        attendanceDate: oldDate,
        records: [{ studentId: 1, status: 'present' }],
      });

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/2-day window/i);
  });

  test('POST /api/attendance/bulk allows admin to mark older dates transactionally', async () => {
    const token = makeToken(1, 'admin');
    const oldDate = isoDaysAgo(10);
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1 }]) // section belongs to class
      .mockResolvedValueOnce({ insertId: 1 }); // audit log

    db.withTransaction.mockImplementationOnce(async (cb) => {
      const conn = { execute: jest.fn().mockResolvedValue([{ affectedRows: 1 }]) };
      return cb(conn);
    });

    const res = await request(app)
      .post('/api/attendance/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({
        classId: 1,
        sectionId: 1,
        attendanceDate: oldDate,
        records: [{ studentId: 1, status: 'present' }, { studentId: 2, status: 'absent' }],
      });

    expect(res.status).toBe(200);
    expect(res.body.data.savedCount).toBe(2);
  });

  test('GET /api/attendance/student/:id calculates attendance percentage', async () => {
    const token = makeToken(10, 'student');
    db.query
      .mockResolvedValueOnce([{ id: 10, full_name: 'S1', role: 'student', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, user_id: 10, class_id: 1, section_id: 1 }]) // ownership
      .mockResolvedValueOnce([{ id: 1, attendance_date: '2026-12-15', status: 'present' }])
      .mockResolvedValueOnce([
        { total_days: 20, attended_days: 15, present_days: 14, absent_days: 5, late_days: 1, excused_days: 0 },
      ]);

    const res = await request(app)
      .get('/api/attendance/student/1')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary.percentage).toBe(75);
  });

  test('GET /api/attendance/defaulters returns students below 75%', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([
        { student_id: 3, full_name: 'Kabir Singh', percentage: 60.0, total_days: 20, attended_days: 12 },
      ]);

    const res = await request(app)
      .get('/api/attendance/defaulters')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].percentage).toBe(60);
  });
});
