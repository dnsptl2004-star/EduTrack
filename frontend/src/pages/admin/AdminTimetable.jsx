import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import { DAYS_OF_WEEK } from '../../utils/format';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Select from '../../components/Select';
import FormInput from '../../components/FormInput';
import ConfirmDialog from '../../components/ConfirmDialog';
import ErrorAlert from '../../components/ErrorAlert';
import TimetableGrid from '../../components/TimetableGrid';

export default function AdminTimetable() {
  const { showToast } = useToast();
  const [slots, setSlots] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [filterSection, setFilterSection] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    classId: '', sectionId: '', subjectId: '', teacherId: '',
    dayOfWeek: 'Monday', periodNumber: 1, startTime: '09:00', endTime: '09:55', roomNo: 'Room-101',
  });

  const loadMeta = useCallback(async () => {
    const [c, sc, su, t] = await Promise.all([
      api.get('/academics/classes'),
      api.get('/academics/sections'),
      api.get('/academics/subjects'),
      api.get('/teachers', { params: { limit: 100 } }),
    ]);
    const secList = sc.data.data || [];
    setClasses(c.data.data || []);
    setSections(secList);
    setSubjects(su.data.data || []);
    setTeachers(t.data.data.items || []);
    if (secList.length && !filterSection) {
      setFilterSection(String(secList[0].id));
    }
  }, [filterSection]);

  const loadSlots = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/timetable', {
        params: filterSection ? { sectionId: filterSection } : {},
      });
      setSlots(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filterSection]);

  useEffect(() => {
    loadMeta().catch(() => {});
  }, [loadMeta]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.post('/timetable', {
        ...form,
        classId: Number(form.classId),
        sectionId: Number(form.sectionId),
        subjectId: Number(form.subjectId),
        teacherId: Number(form.teacherId),
        periodNumber: Number(form.periodNumber),
      });
      showToast('Timetable slot added');
      loadSlots();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/timetable/${deleteTarget.id}`);
      showToast('Slot removed');
      setDeleteTarget(null);
      loadSlots();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Timetable Builder</h2>
        <p className="text-sm text-slate-500">Schedule clash-free class and faculty periods across the week</p>
      </div>

      <ErrorAlert message={error} onRetry={loadSlots} />

      <Card title="Add Period Slot (Clash Detection Enabled)">
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5 items-end">
          <Select label="Class" placeholder="Select class" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, sectionId: '' })} options={classes.map((c) => ({ value: c.id, label: c.name }))} required />
          <Select label="Section" placeholder="Select section" value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} options={sections.filter((s) => !form.classId || Number(s.class_id) === Number(form.classId)).map((s) => ({ value: s.id, label: s.name }))} required />
          <Select label="Subject" placeholder="Select subject" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} options={subjects.map((s) => ({ value: s.id, label: `${s.code} - ${s.name}` }))} required />
          <Select label="Teacher" placeholder="Select teacher" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} options={teachers.map((t) => ({ value: t.id, label: t.full_name }))} required />
          <Select label="Day" value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })} options={DAYS_OF_WEEK.map((d) => ({ value: d, label: d }))} required />
          <FormInput label="Period (1-10)" type="number" min={1} max={10} value={form.periodNumber} onChange={(e) => setForm({ ...form, periodNumber: e.target.value })} required />
          <FormInput label="Start Time" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required />
          <FormInput label="End Time" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required />
          <FormInput label="Room No" value={form.roomNo} onChange={(e) => setForm({ ...form, roomNo: e.target.value })} />
          <Button type="submit"><Plus className="h-4 w-4" /> Add Slot</Button>
        </form>
      </Card>

      <Card
        title="Weekly Timetable Matrix"
        subtitle="Hover over any slot to remove it, or switch between Weekly Grid and List View"
        actions={
          <Select
            placeholder="All Sections"
            value={filterSection}
            onChange={(e) => setFilterSection(e.target.value)}
            options={sections.map((s) => ({ value: s.id, label: `${s.class_name} - Sec ${s.name}` }))}
          />
        }
      >
        <TimetableGrid
          slots={slots}
          loading={loading}
          role="admin"
          onDeleteSlot={setDeleteTarget}
        />
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Timetable Slot"
        message={`Remove ${deleteTarget?.day_of_week} Period ${deleteTarget?.period_number}?`}
      />
    </div>
  );
}
