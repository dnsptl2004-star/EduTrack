import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import Card from '../../components/Card';
import ErrorAlert from '../../components/ErrorAlert';
import TimetableGrid from '../../components/TimetableGrid';

export default function TeacherTimetable() {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/timetable');
      setSlots(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">My Teaching Timetable</h2>
        <p className="text-sm text-slate-500">Weekly lecture schedule across your assigned sections</p>
      </div>
      <ErrorAlert message={error} onRetry={load} />
      <Card title="Weekly Teaching Schedule">
        <TimetableGrid slots={slots} loading={loading} role="teacher" />
      </Card>
    </div>
  );
}
