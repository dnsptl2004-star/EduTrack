import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import Card from '../../components/Card';
import ErrorAlert from '../../components/ErrorAlert';
import TimetableGrid from '../../components/TimetableGrid';

export default function StudentParentTimetable() {
  const { user, selectedChildId } = useAuth();
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = user?.role === 'parent' && selectedChildId ? { studentId: selectedChildId } : {};
      const res = await api.get('/timetable', { params });
      setSlots(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user?.role, selectedChildId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Class Timetable</h2>
        <p className="text-sm text-slate-500">Weekly period schedule, faculty, and lecture rooms</p>
      </div>
      <ErrorAlert message={error} onRetry={load} />
      <Card title="Weekly Class Schedule">
        <TimetableGrid slots={slots} loading={loading} role={user?.role || 'student'} />
      </Card>
    </div>
  );
}
