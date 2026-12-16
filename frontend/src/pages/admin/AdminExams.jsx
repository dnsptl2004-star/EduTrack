import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Button from '../../components/Button';
import FormInput from '../../components/FormInput';
import Select from '../../components/Select';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import Loader from '../../components/Loader';
import ErrorAlert from '../../components/ErrorAlert';

export default function AdminExams() {
  const { showToast } = useToast();
  const [exams, setExams] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [examModal, setExamModal] = useState(false);
  const [subModalExamId, setSubModalExamId] = useState(null);

  const [examForm, setExamForm] = useState({
    sessionId: '', name: '', examType: 'mid_term', startDate: '', endDate: '', isPublished: true,
  });
  const [subForm, setSubForm] = useState({
    classId: '', subjectId: '', examDate: '', maxMarks: 100, passMarks: 40,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [e, se, cl, su] = await Promise.all([
        api.get('/exams'),
        api.get('/academics/sessions'),
        api.get('/academics/classes'),
        api.get('/academics/subjects'),
      ]);
      setExams(e.data.data || []);
      setSessions(se.data.data || []);
      setClasses(cl.data.data || []);
      setSubjects(su.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreateExam(e) {
    e.preventDefault();
    try {
      await api.post('/exams', { ...examForm, sessionId: Number(examForm.sessionId) });
      showToast('Exam created');
      setExamModal(false);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function handleAddSubject(e) {
    e.preventDefault();
    try {
      await api.post(`/exams/${subModalExamId}/subjects`, {
        ...subForm,
        classId: Number(subForm.classId),
        subjectId: Number(subForm.subjectId),
        maxMarks: Number(subForm.maxMarks),
        passMarks: Number(subForm.passMarks),
      });
      showToast('Exam subject scheduled');
      setSubModalExamId(null);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  if (loading) return <Loader />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Examinations</h2>
          <p className="text-sm text-slate-500">Schedule exams and subject papers</p>
        </div>
        <Button onClick={() => setExamModal(true)}>
          <Plus className="h-4 w-4" /> Create Exam
        </Button>
      </div>

      <ErrorAlert message={error} onRetry={load} />

      <div className="space-y-4">
        {exams.map((ex) => (
          <Card
            key={ex.id}
            title={ex.name}
            subtitle={`${ex.session_name} | ${ex.start_date} to ${ex.end_date}`}
            actions={
              <div className="flex items-center gap-2">
                <Badge color="blue">{ex.exam_type}</Badge>
                <Button size="sm" variant="secondary" onClick={() => setSubModalExamId(ex.id)}>
                  + Add Subject
                </Button>
              </div>
            }
          >
            {ex.subjects?.length ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ex.subjects.map((s) => (
                  <div key={s.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                    <p className="font-semibold text-slate-900">{s.class_name} — {s.subject_code}</p>
                    <p className="text-slate-600">{s.subject_name}</p>
                    <p className="mt-1 text-slate-500">Date: {s.exam_date} | Max: {s.max_marks} | Pass: {s.pass_marks}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No subjects scheduled yet.</p>
            )}
          </Card>
        ))}
      </div>

      <Modal open={examModal} onClose={() => setExamModal(false)} title="Create Examination">
        <form onSubmit={handleCreateExam} className="space-y-3">
          <Select label="Session" placeholder="Select session" value={examForm.sessionId} onChange={(e) => setExamForm({ ...examForm, sessionId: e.target.value })} options={sessions.map((s) => ({ value: s.id, label: s.name }))} required />
          <FormInput label="Exam Name" value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} required />
          <Select label="Exam Type" value={examForm.examType} onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })} options={[{ value: 'unit_test', label: 'Unit Test' }, { value: 'mid_term', label: 'Mid Term' }, { value: 'final', label: 'Final' }, { value: 'practical', label: 'Practical' }]} />
          <FormInput label="Start Date" type="date" value={examForm.startDate} onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })} required />
          <FormInput label="End Date" type="date" value={examForm.endDate} onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })} required />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setExamModal(false)}>Cancel</Button>
            <Button type="submit">Create Exam</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(subModalExamId)} onClose={() => setSubModalExamId(null)} title="Schedule Exam Subject">
        <form onSubmit={handleAddSubject} className="space-y-3">
          <Select label="Class" placeholder="Select class" value={subForm.classId} onChange={(e) => setSubForm({ ...subForm, classId: e.target.value })} options={classes.map((c) => ({ value: c.id, label: c.name }))} required />
          <Select label="Subject" placeholder="Select subject" value={subForm.subjectId} onChange={(e) => setSubForm({ ...subForm, subjectId: e.target.value })} options={subjects.map((s) => ({ value: s.id, label: `${s.code} - ${s.name}` }))} required />
          <FormInput label="Exam Date" type="date" value={subForm.examDate} onChange={(e) => setSubForm({ ...subForm, examDate: e.target.value })} required />
          <div className="grid grid-cols-2 gap-3">
            <FormInput label="Max Marks" type="number" value={subForm.maxMarks} onChange={(e) => setSubForm({ ...subForm, maxMarks: e.target.value })} required />
            <FormInput label="Pass Marks" type="number" value={subForm.passMarks} onChange={(e) => setSubForm({ ...subForm, passMarks: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSubModalExamId(null)}>Cancel</Button>
            <Button type="submit">Save Subject</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
