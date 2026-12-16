import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import { formatDateTime } from '../../utils/format';
import Card from '../../components/Card';
import Button from '../../components/Button';
import FormInput from '../../components/FormInput';
import Select from '../../components/Select';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import DataTable from '../../components/DataTable';
import ConfirmDialog from '../../components/ConfirmDialog';
import ErrorAlert from '../../components/ErrorAlert';

export default function TeacherAssignments() {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [grades, setGrades] = useState({});

  const [form, setForm] = useState({
    allocationIndex: '0', title: '', description: '', dueDate: '', maxMarks: 20,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, alRes] = await Promise.all([
        api.get('/assignments'),
        api.get('/teachers/assignments'),
      ]);
      setAssignments(aRes.data.data || []);
      setAllocations(alRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    const alloc = allocations[Number(form.allocationIndex)];
    if (!alloc) return;
    try {
      await api.post('/assignments', {
        title: form.title,
        description: form.description,
        classId: alloc.class_id,
        sectionId: alloc.section_id,
        subjectId: alloc.subject_id,
        dueDate: form.dueDate,
        maxMarks: Number(form.maxMarks),
      });
      showToast('Assignment published');
      setCreateOpen(false);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function openSubmissions(asg) {
    setSelectedAssignment(asg);
    try {
      const res = await api.get(`/assignments/${asg.id}/submissions`);
      const list = res.data.data || [];
      setSubmissions(list);
      const map = {};
      list.forEach((s) => {
        map[s.id] = { marksObtained: s.marks_obtained ?? '', feedback: s.feedback ?? '' };
      });
      setGrades(map);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function handleGrade(subId) {
    const g = grades[subId];
    try {
      await api.patch(`/assignments/submissions/${subId}/grade`, {
        marksObtained: Number(g.marksObtained),
        feedback: g.feedback,
      });
      showToast('Submission graded');
      openSubmissions(selectedAssignment);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/assignments/${deleteTarget.id}`);
      showToast('Assignment deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Assignments & Grading</h2>
          <p className="text-sm text-slate-500">Create coursework and evaluate student submissions</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} disabled={!allocations.length}>
          <Plus className="h-4 w-4" /> New Assignment
        </Button>
      </div>

      <ErrorAlert message={error} onRetry={load} />

      <Card>
        <DataTable
          loading={loading}
          data={assignments}
          columns={[
            { key: 'title', label: 'Title' },
            { key: 'class', label: 'Class', render: (r) => `${r.class_name} - ${r.section_name}` },
            { key: 'subject_code', label: 'Subject' },
            { key: 'due_date', label: 'Due Date', render: (r) => formatDateTime(r.due_date) },
            { key: 'submission_count', label: 'Submissions', render: (r) => <Badge color="blue">{r.submission_count}</Badge> },
            {
              key: 'actions',
              label: 'Actions',
              render: (r) => (
                <div className="flex gap-1">
                  <Button size="sm" variant="secondary" onClick={() => openSubmissions(r)}>
                    <Users className="h-3.5 w-3.5" /> Grade
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(r)}>
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Assignment">
        <form onSubmit={handleCreate} className="space-y-3">
          <Select
            label="Class / Subject"
            value={form.allocationIndex}
            onChange={(e) => setForm({ ...form, allocationIndex: e.target.value })}
            options={allocations.map((a, idx) => ({
              value: String(idx),
              label: `${a.class_name}-${a.section_name} (${a.subject_code} ${a.subject_name})`,
            }))}
          />
          <FormInput label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea
            rows={3}
            placeholder="Assignment instructions..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <FormInput label="Due Date" type="datetime-local" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} required />
            <FormInput label="Max Marks" type="number" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Publish</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedAssignment)}
        onClose={() => setSelectedAssignment(null)}
        title={`Submissions — ${selectedAssignment?.title}`}
        maxWidth="max-w-3xl"
      >
        {submissions.length === 0 ? (
          <p className="text-sm text-slate-500">No submissions received yet.</p>
        ) : (
          <div className="space-y-3">
            {submissions.map((s) => (
              <div key={s.id} className="rounded-lg border border-slate-200 p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900">
                    {s.student_name} (Roll {s.roll_no})
                  </span>
                  <Badge color={s.submission_status === 'late' ? 'amber' : 'green'}>
                    {s.submission_status}
                  </Badge>
                </div>
                {s.submission_text && <p className="text-slate-700">{s.submission_text}</p>}
                {s.submission_link && (
                  <a href={s.submission_link} target="_blank" rel="noreferrer" className="text-blue-600 underline block">
                    {s.submission_link}
                  </a>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="number"
                    max={selectedAssignment?.max_marks}
                    min={0}
                    placeholder={`Marks / ${selectedAssignment?.max_marks}`}
                    value={grades[s.id]?.marksObtained ?? ''}
                    onChange={(e) => setGrades({ ...grades, [s.id]: { ...grades[s.id], marksObtained: e.target.value } })}
                    className="w-28 rounded border border-slate-300 px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Feedback"
                    value={grades[s.id]?.feedback ?? ''}
                    onChange={(e) => setGrades({ ...grades, [s.id]: { ...grades[s.id], feedback: e.target.value } })}
                    className="flex-1 rounded border border-slate-300 px-2 py-1"
                  />
                  <Button size="sm" onClick={() => handleGrade(s.id)}>Save Grade</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Assignment"
        message={`Delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
