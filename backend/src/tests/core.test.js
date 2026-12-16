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

describe('P5: Academics, Students, CSV Bulk Import & Teachers', () => {
  test('GET /api/academics/classes returns classes list', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', email: 'admin@edutrack.edu', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, name: 'MCA Semester 1', code: 'MCA-S1', section_count: 2, student_count: 9 }]);

    const res = await request(app)
      .get('/api/academics/classes')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].code).toBe('MCA-S1');
  });

  test('GET /api/students/:id blocks student from viewing another student (ownership check)', async () => {
    const token = makeToken(10, 'student');
    db.query
      .mockResolvedValueOnce([{ id: 10, full_name: 'Student 1', email: 'student1@edutrack.edu', role: 'student', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 2, user_id: 11, class_id: 1, section_id: 1 }]); // target student belongs to user 11

    const res = await request(app)
      .get('/api/students/2')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  test('POST /api/students/bulk-import validates rows, admits valid rows, and reports row errors', async () => {
    const token = makeToken(1, 'admin');
    const csvText = [
      'full_name,email,admission_no,roll_no,class_code,section_name,gender',
      'Valid Student,valid@edutrack.edu,ADM901,10,MCA-S1,A,Female',
      'Bad Email,not-an-email,ADM902,11,MCA-S1,A,Male',
      'Unknown Class,unknown@edutrack.edu,ADM903,12,XYZ,A,Male',
    ].join('\n');

    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', email: 'admin@edutrack.edu', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ class_id: 1, class_code: 'MCA-S1', section_id: 1, section_name: 'A' }]) // class-section map
      .mockResolvedValueOnce({ insertId: 1 }) // audit inside admitStudent
      .mockResolvedValueOnce([{ id: 50, user_id: 100, class_id: 1, section_id: 1 }]) // assertCanAccessStudent
      .mockResolvedValueOnce([{ id: 50, user_id: 100, full_name: 'Valid Student', admission_no: 'ADM901' }]) // getStudentById
      .mockResolvedValueOnce([]) // guardians
      .mockResolvedValueOnce({ insertId: 2 }); // bulk import audit

    db.withTransaction.mockImplementationOnce(async (cb) => {
      const conn = {
        execute: jest
          .fn()
          .mockResolvedValueOnce([[{ id: 1, class_id: 1 }], []]) // section check
          .mockResolvedValueOnce([[], []]) // dup email check
          .mockResolvedValueOnce([[], []]) // dup admission_no check
          .mockResolvedValueOnce([[], []]) // dup roll_no check
          .mockResolvedValueOnce([{ insertId: 100 }, []]) // insert user
          .mockResolvedValueOnce([{ insertId: 50 }, []]), // insert student
      };
      return cb(conn);
    });

    const res = await request(app)
      .post('/api/students/bulk-import')
      .set('Authorization', `Bearer ${token}`)
      .send({ csvText });

    expect(res.status).toBe(200);
    expect(res.body.data.totalRows).toBe(3);
    expect(res.body.data.createdCount).toBe(1);
    expect(res.body.data.failedCount).toBe(2);
    expect(res.body.data.errors).toHaveLength(2);
  });

  test('GET /api/teachers/:id/workload blocks teacher from viewing another teacher workload', async () => {
    const token = makeToken(2, 'teacher');
    db.query
      .mockResolvedValueOnce([{ id: 2, full_name: 'Teacher 1', email: 'teacher1@edutrack.edu', role: 'teacher', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, user_id: 2 }]); // teacher1 has id=1, requesting id=2

    const res = await request(app)
      .get('/api/teachers/2/workload')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });
});
