import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { useAuth } from './hooks/useAuth';
import { getRoleHomePath } from './utils/format';
import ProtectedRoute from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/LoginPage';
import ProfilePage from './pages/ProfilePage';
import NotFoundPage from './pages/NotFoundPage';
import UnauthorizedPage from './pages/UnauthorizedPage';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminStudents from './pages/admin/AdminStudents';
import AdminTeachers from './pages/admin/AdminTeachers';
import AdminAcademics from './pages/admin/AdminAcademics';
import AdminTeacherAssignments from './pages/admin/AdminTeacherAssignments';
import AdminTimetable from './pages/admin/AdminTimetable';
import AdminExams from './pages/admin/AdminExams';
import AdminMarks from './pages/admin/AdminMarks';
import AdminAnnouncements from './pages/admin/AdminAnnouncements';
import AdminReports from './pages/admin/AdminReports';
import AdminUsers from './pages/admin/AdminUsers';
import AdminAuditLogs from './pages/admin/AdminAuditLogs';

import TeacherDashboard from './pages/teacher/TeacherDashboard';
import TeacherClasses from './pages/teacher/TeacherClasses';
import TeacherAttendance from './pages/teacher/TeacherAttendance';
import TeacherAssignments from './pages/teacher/TeacherAssignments';
import TeacherMarks from './pages/teacher/TeacherMarks';
import TeacherTimetable from './pages/teacher/TeacherTimetable';

import StudentParentDashboard from './pages/portal/StudentParentDashboard';
import StudentParentAttendance from './pages/portal/StudentParentAttendance';
import StudentParentTimetable from './pages/portal/StudentParentTimetable';
import StudentParentAssignments from './pages/portal/StudentParentAssignments';
import StudentParentResults from './pages/portal/StudentParentResults';
import StudentParentAnnouncements from './pages/portal/StudentParentAnnouncements';

function HomeRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={getRoleHomePath(user?.role)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Shared authenticated routes */}
            <Route element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'parent']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* Admin Portal */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/students" element={<AdminStudents />} />
                <Route path="/admin/teachers" element={<AdminTeachers />} />
                <Route path="/admin/academics" element={<AdminAcademics />} />
                <Route path="/admin/teacher-assignments" element={<AdminTeacherAssignments />} />
                <Route path="/admin/timetable" element={<AdminTimetable />} />
                <Route path="/admin/exams" element={<AdminExams />} />
                <Route path="/admin/marks" element={<AdminMarks />} />
                <Route path="/admin/announcements" element={<AdminAnnouncements />} />
                <Route path="/admin/reports" element={<AdminReports />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
              </Route>
            </Route>

            {/* Teacher Portal */}
            <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
                <Route path="/teacher/classes" element={<TeacherClasses />} />
                <Route path="/teacher/attendance" element={<TeacherAttendance />} />
                <Route path="/teacher/assignments" element={<TeacherAssignments />} />
                <Route path="/teacher/marks" element={<TeacherMarks />} />
                <Route path="/teacher/timetable" element={<TeacherTimetable />} />
              </Route>
            </Route>

            {/* Student Portal */}
            <Route element={<ProtectedRoute allowedRoles={['student']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="/student/dashboard" element={<StudentParentDashboard />} />
                <Route path="/student/attendance" element={<StudentParentAttendance />} />
                <Route path="/student/timetable" element={<StudentParentTimetable />} />
                <Route path="/student/assignments" element={<StudentParentAssignments />} />
                <Route path="/student/results" element={<StudentParentResults />} />
                <Route path="/student/announcements" element={<StudentParentAnnouncements />} />
              </Route>
            </Route>

            {/* Parent Portal */}
            <Route element={<ProtectedRoute allowedRoles={['parent']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="/parent/dashboard" element={<StudentParentDashboard />} />
                <Route path="/parent/attendance" element={<StudentParentAttendance />} />
                <Route path="/parent/timetable" element={<StudentParentTimetable />} />
                <Route path="/parent/assignments" element={<StudentParentAssignments />} />
                <Route path="/parent/results" element={<StudentParentResults />} />
                <Route path="/parent/announcements" element={<StudentParentAnnouncements />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
