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

describe('P9: Announcements, Dashboards, Reports & Audit Logs', () => {
  test('POST /api/announcements publishes announcement for admin', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce({ insertId: 10 })
      .mockResolvedValueOnce({ insertId: 1 })
      .mockResolvedValueOnce([{ id: 10, title: 'Exam Notice', target_type: 'all' }]);

    const res = await request(app)
      .post('/api/announcements')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Exam Notice', content: 'Finals start next month.', targetType: 'all' });

    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Exam Notice');
  });

  test('GET /api/dashboard/admin returns KPIs and chart series', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ totalStudents: 30, totalTeachers: 8, totalClasses: 4, totalSubjects: 6 }])
      .mockResolvedValueOnce([{ date: '2026-12-15', present: 28, absent: 2 }])
      .mockResolvedValueOnce([{ className: 'MCA Semester 1', students: 9 }])
      .mockResolvedValueOnce([{ cnt: 4 }])
      .mockResolvedValueOnce([{ id: 1, title: 'Notice' }]);

    const res = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.kpis.totalStudents).toBe(30);
    expect(res.body.data.kpis.defaultersCount).toBe(4);
  });

  test('GET /api/reports/defaulters?format=csv exports CSV', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([
        { student_id: 3, full_name: 'Kabir', admission_no: 'ADM03', roll_no: '03', class_name: 'MCA-S1', section_name: 'A', total_days: 20, attended_days: 12, percentage: 60 },
      ]);

    const res = await request(app)
      .get('/api/reports/defaulters?format=csv')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('Kabir');
  });

  test('GET /api/audit-logs restricts non-admin access (403) and returns logs for admin', async () => {
    const teacherToken = makeToken(2, 'teacher');
    db.query.mockResolvedValueOnce([{ id: 2, full_name: 'T1', role: 'teacher', is_active: 1 }]);
    const forbidden = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(forbidden.status).toBe(403);

    const adminToken = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ total: 1 }])
      .mockResolvedValueOnce([{ id: 1, action: 'LOGIN_FAILED', entity_type: 'auth' }]);

    const ok = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.data.items).toHaveLength(1);
  });
});
