import { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDateTime } from '../../utils/format';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import FormInput from '../../components/FormInput';
import Badge from '../../components/Badge';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import ErrorAlert from '../../components/ErrorAlert';

export default function StudentParentAssignments() {
  const { user, selectedChildId } = useAuth();
  const { showToast } = useToast();
  const isStudent = user?.role === 'student';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitTarget, setSubmitTarget] = useState(null);
  const [form, setForm] = useState({ submissionText: '', submissionLink: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!isStudent && !selectedChildId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = !isStudent ? { studentId: selectedChildId } : {};
      const res = await api.get('/assignments', { params });
      setItems(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isStudent, selectedChildId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/assignments/${submitTarget.id}/submit`, form);
      showToast('Assignment submitted');
      setSubmitTarget(null);
      setForm({ submissionText: '', submissionLink: '' });
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loader />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Assignments</h2>
        <p className="text-sm text-slate-500">Coursework deadlines, submission status, and grades</p>
      </div>
      <ErrorAlert message={error} onRetry={load} />

      {items.length === 0 ? <EmptyState title="No assignments assigned yet" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((a) => (
            <Card
              key={a.id}
              title={a.title}
              subtitle={`${a.subject_code} - ${a.subject_name} • Due ${formatDateTime(a.due_date)}`}
              actions={
                a.my_submission_status ? (
                  <Badge color={a.my_submission_status === 'late' ? 'amber' : 'green'}>
                    {a.my_submission_status === 'late' ? 'Submitted Late' : 'Submitted On Time'}
                  </Badge>
                ) : (
                  <Badge color="slate">Pending</Badge>
                )
              }
            >
              <p className="text-sm text-slate-600">{a.description}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">
                  Max Marks: <strong>{a.max_marks}</strong>
                  {a.my_marks !== null && a.my_marks !== undefined && (
                    <> | Obtained: <strong className="text-blue-700">{a.my_marks}</strong></>
                  )}
                </span>
                {isStudent && (
                  <Button size="sm" onClick={() => setSubmitTarget(a)}>
                    <Send className="h-3.5 w-3.5" /> {a.my_submission_status ? 'Resubmit' : 'Submit'}
                  </Button>
                )}
              </div>
              {a.my_feedback && (
                <p className="mt-2 rounded bg-blue-50 p-2 text-xs text-blue-900">
                  Faculty Feedback: {a.my_feedback}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={Boolean(submitTarget)} onClose={() => setSubmitTarget(null)} title={`Submit — ${submitTarget?.title}`}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Answer / Notes</label>
            <textarea
              rows={4}
              value={form.submissionText}
              onChange={(e) => setForm({ ...form, submissionText: e.target.value })}
              placeholder="Write your submission summary..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm"
            />
          </div>
          <FormInput
            label="Submission Link (GitHub / Drive URL)"
            type="url"
            placeholder="https://github.com/..."
            value={form.submissionLink}
            onChange={(e) => setForm({ ...form, submissionLink: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSubmitTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit Work</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
