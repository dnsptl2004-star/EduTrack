const express = require('express');
const authRoutes = require('./auth.routes');
const usersRoutes = require('./users.routes');
const academicsRoutes = require('./academics.routes');
const studentsRoutes = require('./students.routes');
const teachersRoutes = require('./teachers.routes');
const attendanceRoutes = require('./attendance.routes');
const timetableRoutes = require('./timetable.routes');
const assignmentsRoutes = require('./assignments.routes');
const examsRoutes = require('./exams.routes');
const announcementsRoutes = require('./announcements.routes');
const dashboardRoutes = require('./dashboard.routes');
const reportsRoutes = require('./reports.routes');
const auditRoutes = require('./audit.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/academics', academicsRoutes);
router.use('/students', studentsRoutes);
router.use('/teachers', teachersRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/timetable', timetableRoutes);
router.use('/assignments', assignmentsRoutes);
router.use('/exams', examsRoutes);
router.use('/announcements', announcementsRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportsRoutes);
router.use('/audit-logs', auditRoutes);

module.exports = router;
