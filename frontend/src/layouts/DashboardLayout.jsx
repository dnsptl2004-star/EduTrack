import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileSpreadsheet,
  Award,
  Megaphone,
  BarChart3,
  ShieldCheck,
  History,
  UserCog,
  LogOut,
  Menu,
  X,
  UserCheck,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NAV_BY_ROLE = {
  admin: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Students', to: '/admin/students', icon: GraduationCap },
    { label: 'Teachers', to: '/admin/teachers', icon: Users },
    { label: 'Academics', to: '/admin/academics', icon: BookOpen },
    { label: 'Teacher Assignments', to: '/admin/teacher-assignments', icon: UserCheck },
    { label: 'Timetable', to: '/admin/timetable', icon: CalendarDays },
    { label: 'Exams', to: '/admin/exams', icon: Award },
    { label: 'Marks Overview', to: '/admin/marks', icon: FileSpreadsheet },
    { label: 'Announcements', to: '/admin/announcements', icon: Megaphone },
    { label: 'Reports', to: '/admin/reports', icon: BarChart3 },
    { label: 'Users', to: '/admin/users', icon: UserCog },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: History },
  ],
  teacher: [
    { label: 'Dashboard', to: '/teacher/dashboard', icon: LayoutDashboard },
    { label: 'My Classes', to: '/teacher/classes', icon: BookOpen },
    { label: 'Attendance Grid', to: '/teacher/attendance', icon: ClipboardCheck },
    { label: 'Assignments', to: '/teacher/assignments', icon: FileSpreadsheet },
    { label: 'Marks Entry', to: '/teacher/marks', icon: Award },
    { label: 'Timetable', to: '/teacher/timetable', icon: CalendarDays },
  ],
  student: [
    { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard },
    { label: 'Attendance', to: '/student/attendance', icon: ClipboardCheck },
    { label: 'Timetable', to: '/student/timetable', icon: CalendarDays },
    { label: 'Assignments', to: '/student/assignments', icon: FileSpreadsheet },
    { label: 'Results & Report Card', to: '/student/results', icon: Award },
    { label: 'Announcements', to: '/student/announcements', icon: Megaphone },
  ],
  parent: [
    { label: 'Dashboard', to: '/parent/dashboard', icon: LayoutDashboard },
    { label: 'Attendance', to: '/parent/attendance', icon: ClipboardCheck },
    { label: 'Timetable', to: '/parent/timetable', icon: CalendarDays },
    { label: 'Assignments', to: '/parent/assignments', icon: FileSpreadsheet },
    { label: 'Results & Report Card', to: '/parent/results', icon: Award },
    { label: 'Announcements', to: '/parent/announcements', icon: Megaphone },
  ],
};

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'ET';
}

export default function DashboardLayout() {
  const { user, logout, selectedChildId, setSelectedChildId } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = NAV_BY_ROLE[user?.role] || [];
  const activeNav = navItems.find((n) => n.to === location.pathname);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Executive Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-gradient-to-b from-slate-900 via-blue-950 to-slate-900 text-slate-200 shadow-xl transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-md shadow-blue-900/50">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-white">EduTrack</span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-blue-300">
                {user?.role} Portal
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Navigation
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-950/40'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-blue-300/80 group-hover:text-white'}`} />
                  <span>{item.label}</span>
                </span>
                {active && <ChevronRight className="h-3.5 w-3.5 text-blue-200" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-1.5 bg-slate-950/30">
          <Link
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
              location.pathname === '/profile'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-blue-300" />
            <span>Profile & Password</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/15 hover:text-red-200"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-3 backdrop-blur-sm sm:px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="capitalize font-medium text-blue-600">{user?.role}</span>
                <span>/</span>
                <span className="text-slate-600 font-medium">
                  {activeNav?.label || (location.pathname === '/profile' ? 'Profile' : 'Overview')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {user?.role === 'parent' && user?.children?.length > 0 && (
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <label htmlFor="child-switcher" className="hidden text-xs font-semibold text-slate-500 sm:inline">
                  Viewing Child:
                </label>
                <select
                  id="child-switcher"
                  value={selectedChildId || ''}
                  onChange={(e) => setSelectedChildId(Number(e.target.value))}
                  className="max-w-[145px] sm:max-w-none truncate rounded-xl border border-blue-200 bg-blue-50/80 px-2.5 py-1.5 text-xs font-semibold text-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {user.children.map((ch) => (
                    <option key={ch.student_id} value={ch.student_id}>
                      {ch.full_name} ({ch.class_name} - {ch.section_name})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Link to="/profile" className="flex items-center gap-2.5 rounded-xl px-2 py-1 hover:bg-slate-100 transition">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white shadow-sm">
                {getInitials(user?.full_name)}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold text-slate-900 leading-tight">{user?.full_name}</p>
                <p className="text-[11px] text-slate-500 leading-tight">{user?.email}</p>
              </div>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
