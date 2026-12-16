import { useCallback, useEffect, useState } from 'react';
import { CheckCheck, Save } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Select from '../../components/Select';
import FormInput from '../../components/FormInput';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import ErrorAlert from '../../components/ErrorAlert';

export default function TeacherAttendance() {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [sectionId, setSectionId] = useState('');
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sheet, setSheet] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Deduplicate assigned sections
  const uniqueSections = Array.from(
    new Map(assignments.map((a) => [a.section_id, a])).values()
  );

  useEffect(() => {
    api.get('/teachers/assignments').then((res) => {
      const list = res.data.data || [];
      setAssignments(list);
      if (list.length) {
        setSectionId(String(list[0].section_id));
        setClassId(String(list[0].class_id));
      }
    }).catch((err) => setError(getErrorMessage(err)));
  }, []);

  const loadSheet = useCallback(async () => {
    if (!sectionId || !date) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/attendance/sheet', { params: { sectionId, date } });
      const rows = (res.data.data || []).map((r) => ({
        ...r,
        status: r.status || 'present',
        remarks: r.remarks || '',
      }));
      setSheet(rows);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [sectionId, date]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet]);

  function markAllPresent() {
    setSheet((prev) => prev.map((r) => ({ ...r, status: 'present' })));
  }

  function updateRow(studentId, field, value) {
    setSheet((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, [field]: value } : r))
    );
  }

  async function handleSave() {
    setSaving(true);
    try {
      await api.post('/attendance/bulk', {
        classId: Number(classId),
        sectionId: Number(sectionId),
        attendanceDate: date,
        records: sheet.map((r) => ({
          studentId: r.student_id,
          status: r.status,
          remarks: r.remarks || '',
        })),
      });
      showToast('Attendance saved successfully');
      loadSheet();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Attendance Grid</h2>
        <p className="text-sm text-slate-500">
          Mark daily attendance for assigned sections (editable within 2 days; no future dates)
        </p>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Assigned Section"
              value={sectionId}
              onChange={(e) => {
                const sec = uniqueSections.find((s) => String(s.section_id) === e.target.value);
                setSectionId(e.target.value);
                setClassId(sec ? String(sec.class_id) : '');
              }}
              options={uniqueSections.map((s) => ({
                value: s.section_id,
                label: `${s.class_name} - Section ${s.section_name}`,
              }))}
            />
            <FormInput
              label="Attendance Date"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={markAllPresent} disabled={!sheet.length}>
              <CheckCheck className="h-4 w-4" /> Mark All Present
            </Button>
            <Button onClick={handleSave} loading={saving} disabled={!sheet.length}>
              <Save className="h-4 w-4" /> Save Attendance
            </Button>
          </div>
        </div>

        <ErrorAlert message={error} onRetry={loadSheet} />

        {loading ? <Loader /> : sheet.length === 0 ? <EmptyState title="No students in section" /> : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Roll</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sheet.map((row) => (
                  <tr key={row.student_id}>
                    <td className="px-4 py-2.5 font-medium">{row.roll_no}</td>
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-slate-900">{row.full_name}</p>
                      <p className="text-xs text-slate-400">{row.admission_no}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {['present', 'absent', 'late', 'excused'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateRow(row.student_id, 'status', st)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize border transition ${
                              row.status === st
                                ? st === 'present'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : st === 'absent'
                                  ? 'bg-red-600 text-white border-red-600'
                                  : st === 'late'
                                  ? 'bg-amber-500 text-white border-amber-500'
                                  : 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={row.remarks}
                        onChange={(e) => updateRow(row.student_id, 'remarks', e.target.value)}
                        placeholder="Optional note"
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1 text-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
