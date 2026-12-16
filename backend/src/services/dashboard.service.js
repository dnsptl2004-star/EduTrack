const { query } = require('../config/db');
const {
  getTeacherByUserId,
  getStudentByUserId,
  getGuardianByUserId,
  assertParentOwnsStudent,
} = require('./ownership.service');
const { listAnnouncements } = require('./announcements.service');
const { getStudentAttendance } = require('./attendance.service');

async function getAdminDashboard(user) {
  const [counts] = await query(
    `SELECT
       (SELECT COUNT(*) FROM students WHERE is_active = 1) AS totalStudents,
       (SELECT COUNT(*) FROM teachers WHERE is_active = 1) AS totalTeachers,
       (SELECT COUNT(*) FROM classes WHERE is_active = 1) AS totalClasses,
       (SELECT COUNT(*) FROM subjects WHERE is_active = 1) AS totalSubjects`
  );

  const attendanceTrend = await query(
    `SELECT attendance_date AS date,
            SUM(CASE WHEN status IN ('present','late','excused') THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent
     FROM attendance
     GROUP BY attendance_date
     ORDER BY attendance_date DESC
     LIMIT 10`
  );

  const classDistribution = await query(
    `SELECT c.name AS className, COUNT(st.id) AS students
     FROM classes c
     LEFT JOIN students st ON st.class_id = c.id AND st.is_active = 1
     WHERE c.is_active = 1
     GROUP BY c.id, c.name
     ORDER BY c.id ASC`
  );

  const defaultersRows = await query(
    `SELECT COUNT(*) AS cnt FROM (
       SELECT student_id
       FROM attendance
       GROUP BY student_id
       HAVING (SUM(CASE WHEN status IN ('present','late','excused') THEN 1 ELSE 0 END) / COUNT(*)) * 100 < 75
     ) d`
  );

  const announcements = await listAnnouncements(user);

  return {
    kpis: {
      totalStudents: Number(counts?.totalStudents || 0),
      totalTeachers: Number(counts?.totalTeachers || 0),
      totalClasses: Number(counts?.totalClasses || 0),
      totalSubjects: Number(counts?.totalSubjects || 0),
      defaultersCount: Number(defaultersRows[0]?.cnt || 0),
    },
    attendanceTrend: attendanceTrend.reverse(),
    classDistribution,
    announcements: announcements.slice(0, 5),
  };
}

async function getTeacherDashboard(user) {
  const teacher = await getTeacherByUserId(user.id);

  const assignments = await query(
    `SELECT ta.id, c.name AS class_name, sec.name AS section_name, sub.code AS subject_code, sub.name AS subject_name,
            (SELECT COUNT(*) FROM students st WHERE st.section_id = ta.section_id AND st.is_active = 1) AS student_count
     FROM teacher_assignments ta
     JOIN classes c ON c.id = ta.class_id
     JOIN sections sec ON sec.id = ta.section_id
     JOIN subjects sub ON sub.id = ta.subject_id
     WHERE ta.teacher_id = ? AND ta.is_active = 1`,
    [teacher.id]
  );

  const [ttCount] = await query(
    'SELECT COUNT(*) AS weeklyPeriods FROM timetable WHERE teacher_id = ? AND is_active = 1',
    [teacher.id]
  );

  const [pendingGrade] = await query(
    `SELECT COUNT(*) AS pendingCount
     FROM assignment_submissions sub
     JOIN assignments a ON a.id = sub.assignment_id
     WHERE a.teacher_id = ? AND sub.marks_obtained IS NULL`,
    [teacher.id]
  );

  const sectionAttendance = await query(
    `SELECT CONCAT(c.code, '-', sec.name) AS sectionName,
            ROUND((SUM(CASE WHEN a.status IN ('present','late','excused') THEN 1 ELSE 0 END) / COUNT(a.id)) * 100, 1) AS percentage
     FROM teacher_assignments ta
     JOIN classes c ON c.id = ta.class_id
     JOIN sections sec ON sec.id = ta.section_id
     JOIN attendance a ON a.section_id = ta.section_id
     WHERE ta.teacher_id = ? AND ta.is_active = 1
     GROUP BY ta.section_id, c.code, sec.name`,
    [teacher.id]
  );

  const announcements = await listAnnouncements(user);

  return {
    teacher,
    kpis: {
      assignedSubjects: assignments.length,
      weeklyPeriods: Number(ttCount?.weeklyPeriods || 0),
      pendingGrading: Number(pendingGrade?.pendingCount || 0),
      totalStudents: assignments.reduce((acc, a) => acc + Number(a.student_count || 0), 0),
    },
    assignments,
    sectionAttendance,
    announcements: announcements.slice(0, 5),
  };
}

async function buildStudentMetrics(user, studentId) {
  const attendanceData = await getStudentAttendance(user, studentId);

  const [studentRow] = await query(
    `SELECT st.*, u.full_name, c.name AS class_name, sec.name AS section_name
     FROM students st
     JOIN users u ON u.id = st.user_id
     JOIN classes c ON c.id = st.class_id
     JOIN sections sec ON sec.id = st.section_id
     WHERE st.id = ? LIMIT 1`,
    [studentId]
  );

  const pendingAssignments = await query(
    `SELECT a.id, a.title, a.due_date, sub.name AS subject_name
     FROM assignments a
     JOIN subjects sub ON sub.id = a.subject_id
     LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = ?
     WHERE a.section_id = ? AND a.is_active = 1 AND s.id IS NULL
     ORDER BY a.due_date ASC LIMIT 5`,
    [studentId, studentRow.section_id]
  );

  const subjectMarks = await query(
    `SELECT sub.code AS subjectCode, sub.name AS subjectName, m.marks_obtained AS marks, es.max_marks AS maxMarks
     FROM marks m
     JOIN exam_subjects es ON es.id = m.exam_subject_id
     JOIN subjects sub ON sub.id = es.subject_id
     WHERE m.student_id = ?
     ORDER BY sub.code ASC`,
    [studentId]
  );

  const announcements = await listAnnouncements(user);

  return {
    student: studentRow,
    attendanceSummary: attendanceData.summary,
    pendingAssignments,
    subjectMarks,
    announcements: announcements.slice(0, 5),
  };
}

async function getStudentDashboard(user) {
  const student = await getStudentByUserId(user.id);
  return buildStudentMetrics(user, student.id);
}

async function getParentDashboard(user, requestedStudentId = null) {
  const guardian = await getGuardianByUserId(user.id);
  const children = await query(
    `SELECT s.id AS student_id, u.full_name, s.admission_no, s.roll_no,
            c.name AS class_name, sec.name AS section_name, sg.relationship
     FROM student_guardian sg
     JOIN students s ON s.id = sg.student_id AND s.is_active = 1
     JOIN users u ON u.id = s.user_id AND u.is_active = 1
     JOIN classes c ON c.id = s.class_id
     JOIN sections sec ON sec.id = s.section_id
     WHERE sg.guardian_id = ?
     ORDER BY s.id ASC`,
    [guardian.id]
  );

  if (!children.length) {
    return { children: [], activeChild: null };
  }

  const targetId = requestedStudentId ? Number(requestedStudentId) : children[0].student_id;
  await assertParentOwnsStudent(guardian.id, targetId);
  const activeChild = await buildStudentMetrics(user, targetId);

  return { children, activeChild };
}

module.exports = {
  getAdminDashboard,
  getTeacherDashboard,
  getStudentDashboard,
  getParentDashboard,
};
