import { useCallback, useEffect, useState } from 'react';
import { Award, ClipboardCheck, FileText, GraduationCap } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { getErrorMessage } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import { formatDate } from '../../utils/format';
import StatCard from '../../components/StatCard';
import Card from '../../components/Card';
import Loader from '../../components/Loader';
import ErrorAlert from '../../components/ErrorAlert';
import Badge from '../../components/Badge';

export default function StudentParentDashboard() {
  const { user, selectedChildId } = useAuth();
  const isParent = user?.role === 'parent';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (isParent && !selectedChildId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = isParent
        ? await api.get('/dashboard/parent', { params: { studentId: selectedChildId } })
        : await api.get('/dashboard/student');
      setData(isParent ? res.data.data.activeChild : res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isParent, selectedChildId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Loader label="Loading portal dashboard..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;
  if (!data) return <ErrorAlert message="No student record linked to this account." />;

  const summary = data.attendanceSummary || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          {isParent ? `Parent Dashboard — ${data.student?.full_name}` : 'Student Dashboard'}
        </h2>
        <p className="text-sm text-slate-500">
          {data.student?.class_name} - Section {data.student?.section_name} • Adm No: {data.student?.admission_no}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Attendance" value={`${summary.percentage ?? 0}%`} subtitle={`${summary.attendedDays ?? 0}/${summary.totalDays ?? 0} days`} icon={ClipboardCheck} tone={Number(summary.percentage) < 75 ? 'red' : 'emerald'} />
        <StatCard title="Pending Assignments" value={data.pendingAssignments?.length || 0} icon={FileText} tone="amber" />
        <StatCard title="Subjects Graded" value={data.subjectMarks?.length || 0} icon={Award} tone="blue" />
        <StatCard title="Roll Number" value={data.student?.roll_no || '-'} icon={GraduationCap} tone="blue" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent Exam Marks">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.subjectMarks || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="subjectCode" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="marks" name="Marks Obtained" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Upcoming Pending Assignments">
          {data.pendingAssignments?.length ? (
            <div className="divide-y divide-slate-100">
              {data.pendingAssignments.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                    <p className="text-xs text-slate-500">{a.subject_name}</p>
                  </div>
                  <Badge color="amber">Due {formatDate(a.due_date)}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">All assignments submitted!</p>
          )}
        </Card>
      </div>

      <Card title="Latest Announcements">
        {data.announcements?.length ? (
          <div className="divide-y divide-slate-100">
            {data.announcements.map((a) => (
              <div key={a.id} className="py-2.5">
                <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{a.content}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No announcements.</p>
        )}
      </Card>
    </div>
  );
}
