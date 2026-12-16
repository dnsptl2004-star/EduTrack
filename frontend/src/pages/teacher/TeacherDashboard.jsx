import { useEffect, useState } from 'react';
import { BookOpen, Clock, FileCheck, Users } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { getErrorMessage } from '../../api/client';
import StatCard from '../../components/StatCard';
import Card from '../../components/Card';
import Loader from '../../components/Loader';
import ErrorAlert from '../../components/ErrorAlert';
import Badge from '../../components/Badge';
import { formatDate } from '../../utils/format';

export default function TeacherDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/teacher');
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

  if (loading) return <Loader label="Loading teacher dashboard..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Faculty Dashboard</h2>
        <p className="text-sm text-slate-500">
          {data?.teacher?.department} • {data?.teacher?.qualification}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Assigned Subjects" value={kpis.assignedSubjects} icon={BookOpen} tone="blue" />
        <StatCard title="Weekly Periods" value={kpis.weeklyPeriods} icon={Clock} tone="emerald" />
        <StatCard title="Pending Grading" value={kpis.pendingGrading} icon={FileCheck} tone="amber" />
        <StatCard title="Class Seats" value={kpis.totalStudents} icon={Users} tone="blue" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Section Attendance Overview (%)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.sectionAttendance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="sectionName" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="percentage" name="Attendance %" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Recent Announcements">
          {data?.announcements?.length ? (
            <div className="divide-y divide-slate-100">
              {data.announcements.map((a) => (
                <div key={a.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                    <Badge color="blue">{a.target_type}</Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{a.content}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{formatDate(a.created_at)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No announcements.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
