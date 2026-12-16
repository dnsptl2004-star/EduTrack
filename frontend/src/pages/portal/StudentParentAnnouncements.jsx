import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { formatDateTime } from '../../utils/format';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import ErrorAlert from '../../components/ErrorAlert';

export default function StudentParentAnnouncements() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/announcements');
      setItems(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loader />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Announcements & Circulars</h2>
        <p className="text-sm text-slate-500">Relevant campus and class updates</p>
      </div>
      <ErrorAlert message={error} onRetry={load} />
      {items.length === 0 ? <EmptyState title="No active announcements" /> : (
        <div className="space-y-3">
          {items.map((a) => (
            <Card key={a.id} title={a.title} actions={<Badge color="blue">{a.target_type}</Badge>}>
              <p className="text-sm text-slate-700">{a.content}</p>
              <p className="mt-2 text-xs text-slate-400">Published {formatDateTime(a.created_at)}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
