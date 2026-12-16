import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Select from '../../components/Select';
import DataTable from '../../components/DataTable';
import ConfirmDialog from '../../components/ConfirmDialog';
import ErrorAlert from '../../components/ErrorAlert';

export default function AdminTeacherAssignments() {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ teacherId: '', classId: '', sectionId: '', subjectId: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, tRes, cRes, sRes, subRes] = await Promise.all([
        api.get('/teachers/assignments'),
        api.get('/teachers', { params: { limit: 100 } }),
        api.get('/academics/classes'),
        api.get('/academics/sections'),
        api.get('/academics/subjects'),
      ]);
      setAssignments(aRes.data.data || []);
      setTeachers(tRes.data.data.items || []);
      setClasses(cRes.data.data || []);
      setSections(sRes.data.data || []);
      setSubjects(subRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAssign(e) {
    e.preventDefault();
    try {
      await api.post('/teachers/assignments', {
        teacherId: Number(form.teacherId),
        classId: Number(form.classId),
        sectionId: Number(form.sectionId),
        subjectId: Number(form.subjectId),
      });
      showToast('Teacher assigned successfully');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/teachers/assignments/${deleteTarget.id}`);
      showToast('Assignment removed');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Teacher Assignments</h2>
        <p className="text-sm text-slate-500">Assign faculty to class sections and subjects (controls teacher access scope)</p>
      </div>

      <ErrorAlert message={error} onRetry={load} />

      <Card title="Assign Faculty">
        <form onSubmit={handleAssign} className="grid gap-3 sm:grid-cols-5 items-end">
          <Select label="Teacher" placeholder="Select teacher" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} options={teachers.map((t) => ({ value: t.id, label: t.full_name }))} required />
          <Select label="Class" placeholder="Select class" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, sectionId: '' })} options={classes.map((c) => ({ value: c.id, label: c.name }))} required />
          <Select label="Section" placeholder="Select section" value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} options={sections.filter((s) => !form.classId || Number(s.class_id) === Number(form.classId)).map((s) => ({ value: s.id, label: s.name }))} required />
          <Select label="Subject" placeholder="Select subject" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} options={subjects.map((s) => ({ value: s.id, label: `${s.code} - ${s.name}` }))} required />
          <Button type="submit">Assign</Button>
        </form>
      </Card>

      <Card title="Current Allocations">
        <DataTable
          loading={loading}
          data={assignments}
          columns={[
            { key: 'teacher_name', label: 'Teacher' },
            { key: 'class_name', label: 'Class' },
            { key: 'section_name', label: 'Section' },
            { key: 'subject_code', label: 'Code' },
            { key: 'subject_name', label: 'Subject' },
            { key: 'student_count', label: 'Students' },
            {
              key: 'actions',
              label: 'Actions',
              render: (r) => (
                <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(r)}>
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove Assignment"
        message={`Unassign ${deleteTarget?.teacher_name} from ${deleteTarget?.class_name}-${deleteTarget?.section_name} (${deleteTarget?.subject_code})?`}
      />
    </div>
  );
}
