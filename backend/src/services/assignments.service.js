const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./audit.service');
const {
  getTeacherByUserId,
  getStudentByUserId,
  getGuardianByUserId,
  assertTeacherOwnsSection,
  assertParentOwnsStudent,
} = require('./ownership.service');

async function listAssignments(user, queryParams) {
  const where = ['a.is_active = 1'];
  const params = [];
  let studentIdForSub = null;

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    where.push('a.teacher_id = ?');
    params.push(teacher.id);
  } else if (user.role === 'student') {
    const student = await getStudentByUserId(user.id);
    studentIdForSub = student.id;
    where.push('a.section_id = ?');
    params.push(student.section_id);
  } else if (user.role === 'parent') {
    const guardian = await getGuardianByUserId(user.id);
    if (!queryParams.studentId) {
      throw new ApiError(400, 'studentId is required for parent assignment view');
    }
    await assertParentOwnsStudent(guardian.id, Number(queryParams.studentId));
    const stRows = await query('SELECT id, section_id FROM students WHERE id = ? LIMIT 1', [queryParams.studentId]);
    studentIdForSub = stRows[0].id;
    where.push('a.section_id = ?');
    params.push(stRows[0].section_id);
  }

  if (queryParams.classId) {
    where.push('a.class_id = ?');
    params.push(Number(queryParams.classId));
  }
  if (queryParams.sectionId) {
    where.push('a.section_id = ?');
    params.push(Number(queryParams.sectionId));
  }

  const subSelect = studentIdForSub
    ? `, (SELECT sub.submission_status FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.student_id = ? LIMIT 1) AS my_submission_status,
         (SELECT sub.marks_obtained FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.student_id = ? LIMIT 1) AS my_marks,
         (SELECT sub.feedback FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.student_id = ? LIMIT 1) AS my_feedback`
    : '';
  const selectParams = studentIdForSub
    ? [Number(studentIdForSub), Number(studentIdForSub), Number(studentIdForSub)]
    : [];

  return query(
    `SELECT a.id, a.title, a.description, a.class_id, c.name AS class_name,
            a.section_id, sec.name AS section_name, a.subject_id, subj.code AS subject_code, subj.name AS subject_name,
            a.teacher_id, u.full_name AS teacher_name, a.due_date, a.max_marks, a.created_at,
            (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submission_count
            ${subSelect}
     FROM assignments a
     JOIN classes c ON c.id = a.class_id
     JOIN sections sec ON sec.id = a.section_id
     JOIN subjects subj ON subj.id = a.subject_id
     JOIN teachers t ON t.id = a.teacher_id
     JOIN users u ON u.id = t.user_id
     WHERE ${where.join(' AND ')}
     ORDER BY a.due_date DESC`,
    [...selectParams, ...params]
  );
}

async function createAssignment(user, data, ipAddress) {
  let teacherId;
  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    await assertTeacherOwnsSection(teacher.id, data.sectionId, data.subjectId);
    teacherId = teacher.id;
  } else {
    const ta = await query(
      'SELECT teacher_id FROM teacher_assignments WHERE section_id = ? AND subject_id = ? AND is_active = 1 LIMIT 1',
      [data.sectionId, data.subjectId]
    );
    if (!ta.length) {
      throw new ApiError(400, 'No teacher is assigned to this section and subject');
    }
    teacherId = ta[0].teacher_id;
  }

  const dueFormatted = new Date(data.dueDate).toISOString().slice(0, 19).replace('T', ' ');
  const result = await query(
    `INSERT INTO assignments (title, description, class_id, section_id, subject_id, teacher_id, due_date, max_marks, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [data.title, data.description, data.classId, data.sectionId, data.subjectId, teacherId, dueFormatted, data.maxMarks]
  );

  await logAudit({
    userId: user.id,
    action: 'ASSIGNMENT_CREATED',
    entityType: 'assignments',
    entityId: result.insertId,
    details: { title: data.title, sectionId: data.sectionId },
    ipAddress,
  });

  const rows = await query('SELECT * FROM assignments WHERE id = ? LIMIT 1', [result.insertId]);
  return rows[0];
}

async function deleteAssignment(user, assignmentId, ipAddress) {
  const rows = await query('SELECT * FROM assignments WHERE id = ? AND is_active = 1 LIMIT 1', [assignmentId]);
  if (!rows.length) throw new ApiError(404, 'Assignment not found');

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    if (Number(rows[0].teacher_id) !== Number(teacher.id)) {
      throw new ApiError(403, 'You can only delete your own assignments');
    }
  }

  await query('UPDATE assignments SET is_active = 0 WHERE id = ?', [assignmentId]);
  await logAudit({
    userId: user.id,
    action: 'ASSIGNMENT_DELETED',
    entityType: 'assignments',
    entityId: assignmentId,
    ipAddress,
  });
  return true;
}

async function submitAssignment(user, assignmentId, data, ipAddress) {
  const student = await getStudentByUserId(user.id);
  const rows = await query('SELECT * FROM assignments WHERE id = ? AND is_active = 1 LIMIT 1', [assignmentId]);
  if (!rows.length) throw new ApiError(404, 'Assignment not found');

  const assignment = rows[0];
  if (Number(assignment.section_id) !== Number(student.section_id)) {
    throw new ApiError(403, 'This assignment is not for your class section');
  }

  const now = new Date();
  const due = new Date(assignment.due_date);
  const status = now > due ? 'late' : 'on_time';

  await query(
    `INSERT INTO assignment_submissions (assignment_id, student_id, submission_text, submission_link, submitted_at, submission_status)
     VALUES (?, ?, ?, ?, NOW(), ?)
     ON DUPLICATE KEY UPDATE
       submission_text = VALUES(submission_text),
       submission_link = VALUES(submission_link),
       submitted_at = NOW(),
       submission_status = VALUES(submission_status)`,
    [assignmentId, student.id, data.submissionText || null, data.submissionLink || null, status]
  );

  await logAudit({
    userId: user.id,
    action: 'ASSIGNMENT_SUBMITTED',
    entityType: 'assignment_submissions',
    entityId: `${assignmentId}:${student.id}`,
    details: { status },
    ipAddress,
  });

  return { assignmentId: Number(assignmentId), studentId: student.id, submissionStatus: status };
}

async function getSubmissions(user, assignmentId) {
  const rows = await query('SELECT * FROM assignments WHERE id = ? AND is_active = 1 LIMIT 1', [assignmentId]);
  if (!rows.length) throw new ApiError(404, 'Assignment not found');

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    if (Number(rows[0].teacher_id) !== Number(teacher.id)) {
      throw new ApiError(403, 'You can only view submissions for your own assignments');
    }
  }

  return query(
    `SELECT sub.*, u.full_name AS student_name, st.admission_no, st.roll_no
     FROM assignment_submissions sub
     JOIN students st ON st.id = sub.student_id
     JOIN users u ON u.id = st.user_id
     WHERE sub.assignment_id = ?
     ORDER BY sub.submitted_at DESC`,
    [assignmentId]
  );
}

async function gradeSubmission(user, submissionId, data, ipAddress) {
  const subs = await query(
    `SELECT sub.*, a.teacher_id, a.max_marks
     FROM assignment_submissions sub
     JOIN assignments a ON a.id = sub.assignment_id
     WHERE sub.id = ? LIMIT 1`,
    [submissionId]
  );
  if (!subs.length) throw new ApiError(404, 'Submission not found');

  const sub = subs[0];
  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    if (Number(sub.teacher_id) !== Number(teacher.id)) {
      throw new ApiError(403, 'You can only grade submissions for your own assignments');
    }
  }

  if (Number(data.marksObtained) > Number(sub.max_marks)) {
    throw new ApiError(400, `Marks cannot exceed maximum marks (${sub.max_marks})`);
  }

  await query(
    'UPDATE assignment_submissions SET marks_obtained = ?, feedback = ?, graded_by = ?, graded_at = NOW() WHERE id = ?',
    [data.marksObtained, data.feedback || null, user.id, submissionId]
  );

  await logAudit({
    userId: user.id,
    action: 'ASSIGNMENT_GRADED',
    entityType: 'assignment_submissions',
    entityId: submissionId,
    details: { marksObtained: data.marksObtained },
    ipAddress,
  });

  return { id: Number(submissionId), marks_obtained: data.marksObtained, feedback: data.feedback || null };
}

module.exports = {
  listAssignments,
  createAssignment,
  deleteAssignment,
  submitAssignment,
  getSubmissions,
  gradeSubmission,
};
