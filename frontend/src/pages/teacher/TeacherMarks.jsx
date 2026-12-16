import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Select from '../../components/Select';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import ErrorAlert from '../../components/ErrorAlert';

export default function TeacherMarks() {
  const { showToast } = useToast();
  const [exams, setExams] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [examId, setExamId] = useState('');
  const [allocIndex, setAllocIndex] = useState('0');
  const [sheet, setSheet] = useState(null);
  const [marksMap, setMarksMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/exams'), api.get('/teachers/assignments')])
      .then(([e, a]) => {
        const exList = e.data.data || [];
        setExams(exList);
        setAllocations(a.data.data || []);
        if (exList.length) setExamId(String(exList[0].id));
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  const loadSheet = useCallback(async () => {
    const alloc = allocations[Number(allocIndex)];
    if (!examId || !alloc) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/exams/${examId}/marks-sheet`, {
        params: { sectionId: alloc.section_id, subjectId: alloc.subject_id },
      });
      setSheet(res.data.data);
      const map = {};
      (res.data.data.students || []).forEach((s) => {
        map[s.student_id] = {
          marksObtained: s.marks_obtained ?? '',
          remarks: s.remarks ?? '',
        };
      });
      setMarksMap(map);
    } catch (err) {
      setSheet(null);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [examId, allocIndex, allocations]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet]);

  async function handleSave() {
    const alloc = allocations[Number(allocIndex)];
    if (!alloc || !sheet) return;
    setSaving(true);
    try {
      const payloadMarks = sheet.students
        .filter((s) => marksMap[s.student_id]?.marksObtained !== '')
        .map((s) => ({
          studentId: s.student_id,
          marksObtained: Number(marksMap[s.student_id].marksObtained),
          remarks: marksMap[s.student_id].remarks || '',
        }));

      await api.post(`/exams/${examId}/marks`, {
        sectionId: alloc.section_id,
        subjectId: alloc.subject_id,
        marks: payloadMarks,
      });
      showToast('Marks saved successfully');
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
        <h2 className="text-xl font-bold text-slate-900">Marks Entry</h2>
        <p className="text-sm text-slate-500">Enter or update exam marks for your assigned subjects</p>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Examination"
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
              options={exams.map((e) => ({ value: e.id, label: e.name }))}
            />
            <Select
              label="Assigned Class & Subject"
              value={allocIndex}
              onChange={(e) => setAllocIndex(e.target.value)}
              options={allocations.map((a, idx) => ({
                value: String(idx),
                label: `${a.class_name}-${a.section_name} (${a.subject_code})`,
              }))}
            />
          </div>
          {sheet && (
            <Button onClick={handleSave} loading={saving}>
              <Save className="h-4 w-4" /> Save Marks
            </Button>
          )}
        </div>

        <ErrorAlert message={error} onRetry={loadSheet} />

        {loading ? <Loader /> : !sheet ? <EmptyState title="Select an exam and assigned subject" /> : (
          <div className="space-y-3">
            <div className="text-xs text-slate-600">
              Max Marks: <strong>{sheet.examSubject.max_marks}</strong> | Pass Marks: <strong>{sheet.examSubject.pass_marks}</strong>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Roll</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Student</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Marks (0–{sheet.examSubject.max_marks})</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-600">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {sheet.students.map((st) => (
                    <tr key={st.student_id}>
                      <td className="px-4 py-2.5">{st.roll_no}</td>
                      <td className="px-4 py-2.5 font-medium">{st.full_name}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          min={0}
                          max={sheet.examSubject.max_marks}
                          step="0.5"
                          value={marksMap[st.student_id]?.marksObtained ?? ''}
                          onChange={(e) =>
                            setMarksMap({
                              ...marksMap,
                              [st.student_id]: { ...marksMap[st.student_id], marksObtained: e.target.value },
                            })
                          }
                          className="w-28 rounded border border-slate-300 px-2.5 py-1 text-sm"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          value={marksMap[st.student_id]?.remarks ?? ''}
                          onChange={(e) =>
                            setMarksMap({
                              ...marksMap,
                              [st.student_id]: { ...marksMap[st.student_id], remarks: e.target.value },
                            })
                          }
                          placeholder="Optional"
                          className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
