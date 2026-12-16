const request = require('supertest');
const bcrypt = require('bcrypt');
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

describe('P3 & P4: Health, Auth, RBAC, Users & Rate Limiter', () => {
  let demoHash;

  beforeAll(async () => {
    demoHash = await bcrypt.hash('Demo@123', 10);
  });

  test('GET /api/health returns 200 with ok status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
  });

  test('Unknown route returns 404 standardized error', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
  });

  test('POST /api/auth/login succeeds with valid credentials and hides password_hash', async () => {
    db.query
      .mockResolvedValueOnce([
        {
          id: 1,
          full_name: 'Dr. Rajesh Verma',
          email: 'admin@edutrack.edu',
          password_hash: demoHash,
          role: 'admin',
          phone: '9810000001',
          is_active: 1,
        },
      ])
      .mockResolvedValueOnce({ affectedRows: 1 });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@edutrack.edu', password: 'Demo@123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe('admin@edutrack.edu');
    expect(res.body.data.user.password_hash).toBeUndefined();
  });

  test('POST /api/auth/login fails with 401 on wrong password and logs audit event', async () => {
    db.query
      .mockResolvedValueOnce([
        {
          id: 2,
          full_name: 'Teacher One',
          email: 'teacher1@edutrack.edu',
          password_hash: demoHash,
          role: 'teacher',
          is_active: 1,
        },
      ])
      .mockResolvedValueOnce({ insertId: 1 });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'teacher1@edutrack.edu', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(db.query).toHaveBeenCalledTimes(2);
    expect(db.query.mock.calls[1][0]).toContain('INSERT INTO audit_logs');
  });

  test('GET /api/auth/me requires Bearer token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('GET /api/auth/me returns parent profile with linked children', async () => {
    const token = makeToken(40, 'parent');
    db.query
      .mockResolvedValueOnce([
        { id: 40, full_name: 'Parent One', email: 'parent1@edutrack.edu', role: 'parent', phone: '9830000001', is_active: 1 },
      ])
      .mockResolvedValueOnce([{ id: 1, occupation: 'Engineer', address: 'Delhi' }])
      .mockResolvedValueOnce([
        { student_id: 1, full_name: 'Aarav Patel', admission_no: 'ADM2026001', class_name: 'MCA Semester 1', section_name: 'A' },
      ]);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.children).toHaveLength(1);
    expect(res.body.data.password_hash).toBeUndefined();
  });

  test('GET /api/users blocks non-admin roles with 403', async () => {
    const token = makeToken(10, 'student');
    db.query.mockResolvedValueOnce([
      { id: 10, full_name: 'Student One', email: 'student1@edutrack.edu', role: 'student', is_active: 1 },
    ]);

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  test('POST /api/users creates user for admin without returning password_hash', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([
        { id: 1, full_name: 'Admin', email: 'admin@edutrack.edu', role: 'admin', is_active: 1 },
      ])
      .mockResolvedValueOnce([]) // duplicate email check
      .mockResolvedValueOnce({ insertId: 99 }) // insert user
      .mockResolvedValueOnce([
        { id: 99, full_name: 'New Teacher', email: 'newt@edutrack.edu', role: 'teacher', phone: null, is_active: 1 },
      ])
      .mockResolvedValueOnce({ insertId: 10 }); // audit log

    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'New Teacher',
        email: 'newt@edutrack.edu',
        password: 'Password@123',
        role: 'teacher',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe('newt@edutrack.edu');
    expect(res.body.data.password_hash).toBeUndefined();
  });

  test('POST /api/auth/login enforces 5 requests per minute rate limit', async () => {
    // Previous tests already sent 2 login requests from this test IP; send up to 5 then expect 429
    for (let i = 0; i < 3; i++) {
      db.query.mockResolvedValueOnce([]).mockResolvedValueOnce({ insertId: 1 });
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@edutrack.edu', password: 'Wrong' });
    }
    const blocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@edutrack.edu', password: 'Wrong' });

    expect(blocked.status).toBe(429);
  });
});
