import { useCallback, useEffect, useState } from 'react';
import { Trash2, Megaphone } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import { formatDateTime } from '../../utils/format';
import Card from '../../components/Card';
import Button from '../../components/Button';
import FormInput from '../../components/FormInput';
import Select from '../../components/Select';
import Badge from '../../components/Badge';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog';
import ErrorAlert from '../../components/ErrorAlert';

export default function AdminAnnouncements() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    title: '', content: '', targetType: 'all', targetRole: 'student', targetClassId: '', expiresAt: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [a, c] = await Promise.all([
        api.get('/announcements', { params: { includeExpired: 'true' } }),
        api.get('/academics/classes'),
      ]);
      setItems(a.data.data || []);
      setClasses(c.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePublish(e) {
    e.preventDefault();
    try {
      const payload = {
        title: form.title,
        content: form.content,
        targetType: form.targetType,
        expiresAt: form.expiresAt || null,
      };
      if (form.targetType === 'role') payload.targetRole = form.targetRole;
      if (form.targetType === 'class') payload.targetClassId = Number(form.targetClassId);
      await api.post('/announcements', payload);
      showToast('Announcement published');
      setForm({ title: '', content: '', targetType: 'all', targetRole: 'student', targetClassId: '', expiresAt: '' });
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/announcements/${deleteTarget.id}`);
      showToast('Announcement removed');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Announcements</h2>
        <p className="text-sm text-slate-500">Broadcast notices to everyone, a specific role, or a class</p>
      </div>

      <ErrorAlert message={error} onRetry={load} />

      <Card title="Publish New Announcement">
        <form onSubmit={handlePublish} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <Select
              label="Target Audience"
              value={form.targetType}
              onChange={(e) => setForm({ ...form, targetType: e.target.value })}
              options={[{ value: 'all', label: 'All Users' }, { value: 'role', label: 'Specific Role' }, { value: 'class', label: 'Specific Class' }]}
            />
            {form.targetType === 'role' && (
              <Select
                label="Role"
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                options={[{ value: 'teacher', label: 'Teachers' }, { value: 'student', label: 'Students' }, { value: 'parent', label: 'Parents' }]}
              />
            )}
            {form.targetType === 'class' && (
              <Select
                label="Class"
                placeholder="Select class"
                value={form.targetClassId}
                onChange={(e) => setForm({ ...form, targetClassId: e.target.value })}
                options={classes.map((c) => ({ value: c.id, label: c.name }))}
                required
              />
            )}
            <FormInput label="Expires At (Optional)" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
          </div>
          <textarea
            rows={3}
            placeholder="Announcement message..."
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            required
            className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none"
          />
          <Button type="submit"><Megaphone className="h-4 w-4" /> Publish Notice</Button>
        </form>
      </Card>

      <Card title="Published Notices">
        {loading ? <Loader /> : items.length === 0 ? <EmptyState title="No announcements" /> : (
          <div className="divide-y divide-slate-100">
            {items.map((a) => (
              <div key={a.id} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-slate-900">{a.title}</h4>
                    <Badge color="blue">
                      {a.target_type === 'role' ? a.target_role : a.target_type === 'class' ? a.target_class_name : 'All'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{a.content}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Posted {formatDateTime(a.created_at)} {a.expires_at ? `• Expires ${formatDateTime(a.expires_at)}` : ''}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(a)}>
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Announcement"
        message={`Delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
