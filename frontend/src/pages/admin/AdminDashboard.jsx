import { useEffect, useState } from 'react';
import { Users, GraduationCap, BookOpen, AlertTriangle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../../api/client';
import StatCard from '../../components/StatCard';
import Card from '../../components/Card';
import Loader from '../../components/Loader';
import ErrorAlert from '../../components/ErrorAlert';
import Badge from '../../components/Badge';
import { formatDate } from '../../utils/format';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/admin');
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loader label="Loading admin dashboard..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Admin Dashboard</h2>
        <p className="text-sm text-slate-500">Institution-wide academic overview</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Active Students" value={kpis.totalStudents} icon={GraduationCap} tone="blue" />
        <StatCard title="Faculty Members" value={kpis.totalTeachers} icon={Users} tone="emerald" />
        <StatCard title="Classes" value={kpis.totalClasses} subtitle={`${kpis.totalSubjects} subjects`} icon={BookOpen} tone="amber" />
        <StatCard title="Attendance Defaulters" value={kpis.defaultersCount} subtitle="Below 75%" icon={AlertTriangle} tone="red" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent Attendance Trend (Last 10 Days)">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.attendanceTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" name="Attended" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Students per Class">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.classDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="className" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="students" name="Students" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Recent Announcements">
        {data?.announcements?.length ? (
          <div className="divide-y divide-slate-100">
            {data.announcements.map((a) => (
              <div key={a.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{a.content}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge color="blue">{a.target_type}</Badge>
                  <span className="text-xs text-slate-400">{formatDate(a.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No active announcements.</p>
        )}
      </Card>
    </div>
  );
}
