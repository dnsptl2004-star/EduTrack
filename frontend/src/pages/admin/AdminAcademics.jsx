import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Tabs from '../../components/Tabs';
import Button from '../../components/Button';
import FormInput from '../../components/FormInput';
import Select from '../../components/Select';
import DataTable from '../../components/DataTable';
import ConfirmDialog from '../../components/ConfirmDialog';
import Badge from '../../components/Badge';
import ErrorAlert from '../../components/ErrorAlert';

export default function AdminAcademics() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('classes');
  const [sessions, setSessions] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classSubjects, setClassSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(null);

  const [newSession, setNewSession] = useState({ name: '', startDate: '', endDate: '', isCurrent: false });
  const [newClass, setNewClass] = useState({ sessionId: '', name: '', code: '' });
  const [newSection, setNewSection] = useState({ classId: '', name: '', capacity: 40 });
  const [newSubject, setNewSubject] = useState({ code: '', name: '', credits: 4 });
  const [newCs, setNewCs] = useState({ classId: '', subjectId: '' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [se, cl, sc, su, cs] = await Promise.all([
        api.get('/academics/sessions'),
        api.get('/academics/classes'),
        api.get('/academics/sections'),
        api.get('/academics/subjects'),
        api.get('/academics/class-subjects'),
      ]);
      setSessions(se.data.data || []);
      setClasses(cl.data.data || []);
      setSections(sc.data.data || []);
      setSubjects(su.data.data || []);
      setClassSubjects(cs.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAction(fn, msg) {
    try {
      await fn();
      showToast(msg);
      loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function handleDelete() {
    if (!confirmDel) return;
    await handleAction(() => api.delete(confirmDel.url), 'Deleted successfully');
    setConfirmDel(null);
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Academic Structure</h2>
        <p className="text-sm text-slate-500">Configure sessions, classes, sections, subjects, and curriculum mapping</p>
      </div>

      <ErrorAlert message={error} onRetry={loadAll} />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'sessions', label: 'Sessions' },
          { id: 'classes', label: 'Classes' },
          { id: 'sections', label: 'Sections' },
          { id: 'subjects', label: 'Subjects' },
          { id: 'classSubjects', label: 'Class Subjects' },
        ]}
      />

      {activeTab === 'sessions' && (
        <Card title="Academic Sessions">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() => api.post('/academics/sessions', newSession), 'Session created');
            }}
            className="mb-4 grid gap-3 sm:grid-cols-4 items-end"
          >
            <FormInput label="Session Name" placeholder="2027-28" value={newSession.name} onChange={(e) => setNewSession({ ...newSession, name: e.target.value })} required />
            <FormInput label="Start Date" type="date" value={newSession.startDate} onChange={(e) => setNewSession({ ...newSession, startDate: e.target.value })} required />
            <FormInput label="End Date" type="date" value={newSession.endDate} onChange={(e) => setNewSession({ ...newSession, endDate: e.target.value })} required />
            <Button type="submit">Add Session</Button>
          </form>
          <DataTable
            loading={loading}
            data={sessions}
            columns={[
              { key: 'name', label: 'Session' },
              { key: 'start_date', label: 'Start' },
              { key: 'end_date', label: 'End' },
              {
                key: 'is_current',
                label: 'Status',
                render: (r) =>
                  r.is_current ? <Badge color="green">Current</Badge> : (
                    <Button size="sm" variant="secondary" onClick={() => handleAction(() => api.patch(`/academics/sessions/${r.id}/current`), 'Current session updated')}>
                      Set Current
                    </Button>
                  ),
              },
            ]}
          />
        </Card>
      )}

      {activeTab === 'classes' && (
        <Card title="Classes">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() => api.post('/academics/classes', { ...newClass, sessionId: Number(newClass.sessionId) }), 'Class created');
            }}
            className="mb-4 grid gap-3 sm:grid-cols-4 items-end"
          >
            <Select label="Session" placeholder="Select session" value={newClass.sessionId} onChange={(e) => setNewClass({ ...newClass, sessionId: e.target.value })} options={sessions.map((s) => ({ value: s.id, label: s.name }))} required />
            <FormInput label="Class Name" placeholder="MCA Semester 5" value={newClass.name} onChange={(e) => setNewClass({ ...newClass, name: e.target.value })} required />
            <FormInput label="Code" placeholder="MCA-S5" value={newClass.code} onChange={(e) => setNewClass({ ...newClass, code: e.target.value })} required />
            <Button type="submit">Add Class</Button>
          </form>
          <DataTable
            loading={loading}
            data={classes}
            columns={[
              { key: 'code', label: 'Code' },
              { key: 'name', label: 'Class Name' },
              { key: 'session_name', label: 'Session' },
              { key: 'section_count', label: 'Sections' },
              { key: 'student_count', label: 'Students' },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDel({ url: `/academics/classes/${r.id}`, label: r.name })}>
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      )}

      {activeTab === 'sections' && (
        <Card title="Sections">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() => api.post('/academics/sections', { ...newSection, classId: Number(newSection.classId), capacity: Number(newSection.capacity) }), 'Section created');
            }}
            className="mb-4 grid gap-3 sm:grid-cols-4 items-end"
          >
            <Select label="Class" placeholder="Select class" value={newSection.classId} onChange={(e) => setNewSection({ ...newSection, classId: e.target.value })} options={classes.map((c) => ({ value: c.id, label: c.name }))} required />
            <FormInput label="Section Name" placeholder="C" value={newSection.name} onChange={(e) => setNewSection({ ...newSection, name: e.target.value })} required />
            <FormInput label="Capacity" type="number" value={newSection.capacity} onChange={(e) => setNewSection({ ...newSection, capacity: e.target.value })} required />
            <Button type="submit">Add Section</Button>
          </form>
          <DataTable
            loading={loading}
            data={sections}
            columns={[
              { key: 'class_name', label: 'Class' },
              { key: 'name', label: 'Section' },
              { key: 'capacity', label: 'Capacity' },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDel({ url: `/academics/sections/${r.id}`, label: `${r.class_name} - ${r.name}` })}>
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      )}

      {activeTab === 'subjects' && (
        <Card title="Subjects">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() => api.post('/academics/subjects', { ...newSubject, credits: Number(newSubject.credits) }), 'Subject created');
            }}
            className="mb-4 grid gap-3 sm:grid-cols-4 items-end"
          >
            <FormInput label="Code" placeholder="CS107" value={newSubject.code} onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })} required />
            <FormInput label="Subject Name" placeholder="Machine Learning" value={newSubject.name} onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })} required />
            <FormInput label="Credits" type="number" value={newSubject.credits} onChange={(e) => setNewSubject({ ...newSubject, credits: e.target.value })} required />
            <Button type="submit">Add Subject</Button>
          </form>
          <DataTable
            loading={loading}
            data={subjects}
            columns={[
              { key: 'code', label: 'Code' },
              { key: 'name', label: 'Subject' },
              { key: 'credits', label: 'Credits' },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDel({ url: `/academics/subjects/${r.id}`, label: r.name })}>
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      )}

      {activeTab === 'classSubjects' && (
        <Card title="Curriculum Mapping (Class-Subjects)">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() => api.post('/academics/class-subjects', { classId: Number(newCs.classId), subjectId: Number(newCs.subjectId) }), 'Subject mapped to class');
            }}
            className="mb-4 grid gap-3 sm:grid-cols-3 items-end"
          >
            <Select label="Class" placeholder="Select class" value={newCs.classId} onChange={(e) => setNewCs({ ...newCs, classId: e.target.value })} options={classes.map((c) => ({ value: c.id, label: c.name }))} required />
            <Select label="Subject" placeholder="Select subject" value={newCs.subjectId} onChange={(e) => setNewCs({ ...newCs, subjectId: e.target.value })} options={subjects.map((s) => ({ value: s.id, label: `${s.code} - ${s.name}` }))} required />
            <Button type="submit">Map Subject</Button>
          </form>
          <DataTable
            loading={loading}
            data={classSubjects}
            columns={[
              { key: 'class_name', label: 'Class' },
              { key: 'subject_code', label: 'Code' },
              { key: 'subject_name', label: 'Subject' },
              { key: 'credits', label: 'Credits' },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDel({ url: `/academics/class-subjects/${r.id}`, label: `${r.class_name} - ${r.subject_code}` })}>
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(confirmDel)}
        onClose={() => setConfirmDel(null)}
        onConfirm={handleDelete}
        title="Confirm Removal"
        message={`Remove ${confirmDel?.label}?`}
        confirmLabel="Remove"
      />
    </div>
  );
}
