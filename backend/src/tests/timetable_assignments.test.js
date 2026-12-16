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

describe('P7: Timetable Clash Detection & Assignments Lifecycle', () => {
  test('POST /api/timetable detects section clash and returns 409', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 15 }]); // section clash found

    const res = await request(app)
      .post('/api/timetable')
      .set('Authorization', `Bearer ${token}`)
      .send({
        classId: 1,
        sectionId: 1,
        subjectId: 1,
        teacherId: 2,
        dayOfWeek: 'Monday',
        periodNumber: 1,
        startTime: '09:00',
        endTime: '09:55',
      });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/section already has a lecture/i);
  });

  test('POST /api/timetable detects teacher double-booking clash and returns 409', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([]) // no section clash
      .mockResolvedValueOnce([{ id: 22, section_id: 2 }]); // teacher busy in section 2

    const res = await request(app)
      .post('/api/timetable')
      .set('Authorization', `Bearer ${token}`)
      .send({
        classId: 1,
        sectionId: 1,
        subjectId: 1,
        teacherId: 2,
        dayOfWeek: 'Monday',
        periodNumber: 1,
        startTime: '09:00',
        endTime: '09:55',
      });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/teacher is already assigned/i);
  });

  test('POST /api/assignments/:id/submit marks submission late when submitted after due date', async () => {
    const token = makeToken(10, 'student');
    db.query
      .mockResolvedValueOnce([{ id: 10, full_name: 'Student 1', role: 'student', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, user_id: 10, section_id: 1 }]) // student profile
      .mockResolvedValueOnce([{ id: 5, section_id: 1, due_date: '2020-01-01 23:59:00' }]) // past due date
      .mockResolvedValueOnce({ insertId: 1 }) // upsert submission
      .mockResolvedValueOnce({ insertId: 1 }); // audit

    const res = await request(app)
      .post('/api/assignments/5/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({ submissionText: 'My assignment work' });

    expect(res.status).toBe(200);
    expect(res.body.data.submissionStatus).toBe('late');
  });

  test('PATCH /api/assignments/submissions/:id/grade rejects marks exceeding max_marks', async () => {
    const token = makeToken(2, 'teacher');
    db.query
      .mockResolvedValueOnce([{ id: 2, full_name: 'T1', role: 'teacher', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, teacher_id: 1, max_marks: 20 }]) // submission
      .mockResolvedValueOnce([{ id: 1, user_id: 2 }]); // teacher profile

    const res = await request(app)
      .patch('/api/assignments/submissions/1/grade')
      .set('Authorization', `Bearer ${token}`)
      .send({ marksObtained: 25, feedback: 'Too high' });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/exceed maximum marks/i);
  });
});
