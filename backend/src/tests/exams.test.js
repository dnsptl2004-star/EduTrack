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
const { calculateGrade } = require('../utils/grades');

function makeToken(userId, role) {
  return jwt.sign({ userId, role }, env.jwt.secret, { expiresIn: '1h' });
}

describe('P8: Exams, Marks Validation, Grading, Ranking, PDF & CSV', () => {
  test('calculateGrade maps all university grade boundaries accurately', () => {
    expect(calculateGrade(95)).toBe('O');
    expect(calculateGrade(85)).toBe('A+');
    expect(calculateGrade(75)).toBe('A');
    expect(calculateGrade(65)).toBe('B');
    expect(calculateGrade(55)).toBe('C');
    expect(calculateGrade(40)).toBe('D');
    expect(calculateGrade(39)).toBe('F');
  });

  test('POST /api/exams/:id/marks rejects marks exceeding max_marks (400)', async () => {
    const token = makeToken(2, 'teacher');
    db.query
      .mockResolvedValueOnce([{ id: 2, full_name: 'T1', role: 'teacher', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, class_id: 1 }]) // section
      .mockResolvedValueOnce([{ id: 1, user_id: 2 }]) // teacher profile
      .mockResolvedValueOnce([{ id: 10 }]) // teacher owns section+subject
      .mockResolvedValueOnce([{ id: 1, max_marks: 100, pass_marks: 40 }]); // exam subject

    const res = await request(app)
      .post('/api/exams/1/marks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sectionId: 1,
        subjectId: 1,
        marks: [{ studentId: 1, marksObtained: 105 }],
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/between 0 and 100/i);
  });

  test('GET /api/exams/:id/results computes grades, pass/fail, and class rank', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, name: 'Mid-Term 2026', start_date: '2026-12-01', end_date: '2026-12-06' }])
      .mockResolvedValueOnce([
        { student_id: 1, full_name: 'Aarav', admission_no: 'ADM1', roll_no: '01', class_id: 1, class_name: 'MCA-S1', section_id: 1, section_name: 'A', subject_id: 1, subject_code: 'CS101', subject_name: 'DSA', max_marks: 100, pass_marks: 40, marks_obtained: 92 },
        { student_id: 2, full_name: 'Diya', admission_no: 'ADM2', roll_no: '02', class_id: 1, class_name: 'MCA-S1', section_id: 1, section_name: 'A', subject_id: 1, subject_code: 'CS101', subject_name: 'DSA', max_marks: 100, pass_marks: 40, marks_obtained: 75 },
        { student_id: 3, full_name: 'Kabir', admission_no: 'ADM3', roll_no: '03', class_id: 1, class_name: 'MCA-S1', section_id: 1, section_name: 'A', subject_id: 1, subject_code: 'CS101', subject_name: 'DSA', max_marks: 100, pass_marks: 40, marks_obtained: 32 },
      ]);

    const res = await request(app)
      .get('/api/exams/1/results')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.results).toHaveLength(3);
    expect(res.body.data.results[0]).toMatchObject({ full_name: 'Aarav', grade: 'O', result: 'PASS', rank: 1 });
    expect(res.body.data.results[1]).toMatchObject({ full_name: 'Diya', grade: 'A', result: 'PASS', rank: 2 });
    expect(res.body.data.results[2]).toMatchObject({ full_name: 'Kabir', grade: 'F', result: 'FAIL', rank: null });
  });

  test('GET /api/exams/:id/student/:studentId/report-card.pdf streams a valid PDF', async () => {
    const token = makeToken(10, 'student');
    db.query
      .mockResolvedValueOnce([{ id: 10, full_name: 'Aarav', role: 'student', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, user_id: 10, class_id: 1, section_id: 1 }]) // ownership
      .mockResolvedValueOnce([{ id: 1, name: 'Mid-Term 2026', start_date: '2026-12-01', end_date: '2026-12-06' }])
      .mockResolvedValueOnce([
        { student_id: 1, full_name: 'Aarav', admission_no: 'ADM1', roll_no: '01', class_id: 1, class_name: 'MCA-S1', section_id: 1, section_name: 'A', subject_id: 1, subject_code: 'CS101', subject_name: 'DSA', max_marks: 100, pass_marks: 40, marks_obtained: 92 },
      ]);

    const res = await request(app)
      .get('/api/exams/1/student/1/report-card.pdf')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(res.body).toString('utf8', 0, 4)).toBe('%PDF');
  });

  test('GET /api/exams/:id/results.csv exports CSV result sheet', async () => {
    const token = makeToken(1, 'admin');
    db.query
      .mockResolvedValueOnce([{ id: 1, full_name: 'Admin', role: 'admin', is_active: 1 }])
      .mockResolvedValueOnce([{ id: 1, name: 'Mid-Term 2026', start_date: '2026-12-01', end_date: '2026-12-06' }])
      .mockResolvedValueOnce([
        { student_id: 1, full_name: 'Aarav', admission_no: 'ADM1', roll_no: '01', class_id: 1, class_name: 'MCA-S1', section_id: 1, section_name: 'A', subject_id: 1, subject_code: 'CS101', subject_name: 'DSA', max_marks: 100, pass_marks: 40, marks_obtained: 92 },
      ]);

    const res = await request(app)
      .get('/api/exams/1/results.csv')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('ADM1');
  });
});
