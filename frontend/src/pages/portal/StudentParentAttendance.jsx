import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import Card from '../../components/Card';
import StatCard from '../../components/StatCard';
import Calendar from '../../components/Calendar';
import FormInput from '../../components/FormInput';
import Loader from '../../components/Loader';
import ErrorAlert from '../../components/ErrorAlert';

export default function StudentParentAttendance() {
  const { user, selectedChildId } = useAuth();
  const studentId = user?.role === 'parent' ? selectedChildId : user?.student?.id;
  const [month, setMonth] = useState('2026-12');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/attendance/student/${studentId}`, { params: { month } });
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [studentId, month]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Loader />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;

  const s = data?.summary || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Attendance Calendar</h2>
          <p className="text-sm text-slate-500">Monthly attendance tracking and overall percentage</p>
        </div>
        <div className="w-44">
          <FormInput label="Month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard title="Attendance %" value={`${s.percentage ?? 0}%`} tone={Number(s.percentage) < 75 ? 'red' : 'emerald'} />
        <StatCard title="Present Days" value={s.presentDays ?? 0} tone="blue" />
        <StatCard title="Absent Days" value={s.absentDays ?? 0} tone="red" />
        <StatCard title="Late / Excused" value={(s.lateDays ?? 0) + (s.excusedDays ?? 0)} tone="amber" />
      </div>

      <Card title={`Calendar — ${month}`}>
        <Calendar month={month} records={data?.records || []} />
      </Card>
    </div>
  );
}
