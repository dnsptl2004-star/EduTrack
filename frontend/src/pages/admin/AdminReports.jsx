import { useCallback, useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import api, { downloadFile, getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Tabs from '../../components/Tabs';
import Button from '../../components/Button';
import Select from '../../components/Select';
import DataTable from '../../components/DataTable';
import Badge from '../../components/Badge';
import ErrorAlert from '../../components/ErrorAlert';

export default function AdminReports() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('attendance');
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);
  const [classId, setClassId] = useState('');
  const [examId, setExamId] = useState('1');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/academics/classes'), api.get('/exams')])
      .then(([c, e]) => {
        setClasses(c.data.data || []);
        const exList = e.data.data || [];
        setExams(exList);
        if (exList.length) setExamId(String(exList[0].id));
      })
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint = `/reports/${tab}`;
      const params = {};
      if (classId) params.classId = classId;
      if (tab === 'results' && examId) params.examId = examId;
      const res = await api.get(endpoint, { params });
      setRows(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, classId, examId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  async function exportReport(format) {
    try {
      const params = new URLSearchParams({ format });
      if (classId) params.set('classId', classId);
      if (tab === 'results' && examId) params.set('examId', examId);
      await downloadFile(`/reports/${tab}?${params.toString()}`, `${tab}-report.${format}`);
      showToast(`Exported ${format.toUpperCase()}`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  const columnsByTab = {
    attendance: [
      { key: 'admission_no', label: 'Adm No' },
      { key: 'full_name', label: 'Student' },
      { key: 'class_name', label: 'Class' },
      { key: 'section_name', label: 'Section' },
      { key: 'total_days', label: 'Total' },
      { key: 'attended_days', label: 'Attended' },
      { key: 'percentage', label: '%', render: (r) => <Badge color={Number(r.percentage) < 75 ? 'red' : 'green'}>{r.percentage}%</Badge> },
    ],
    defaulters: [
      { key: 'admission_no', label: 'Adm No' },
      { key: 'full_name', label: 'Student' },
      { key: 'class_name', label: 'Class' },
      { key: 'section_name', label: 'Section' },
      { key: 'attended_days', label: 'Attended' },
      { key: 'total_days', label: 'Total' },
      { key: 'percentage', label: 'Attendance %', render: (r) => <Badge color="red">{r.percentage}%</Badge> },
    ],
    results: [
      { key: 'rank', label: 'Rank' },
      { key: 'admission_no', label: 'Adm No' },
      { key: 'full_name', label: 'Student' },
      { key: 'class_name', label: 'Class' },
      { key: 'total_obtained', label: 'Obtained' },
      { key: 'percentage', label: '%', render: (r) => `${r.percentage}%` },
      { key: 'grade', label: 'Grade', render: (r) => <Badge color="blue">{r.grade}</Badge> },
      { key: 'result', label: 'Result', render: (r) => <Badge color={r.result === 'PASS' ? 'green' : 'red'}>{r.result}</Badge> },
    ],
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Academic Reports</h2>
          <p className="text-sm text-slate-500">Attendance, low-attendance defaulters (&lt;75%), and exam results</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => exportReport('csv')}><Download className="h-4 w-4" /> Export CSV</Button>
          <Button onClick={() => exportReport('pdf')}><FileText className="h-4 w-4" /> Export PDF</Button>
        </div>
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'attendance', label: 'Attendance Summary' },
          { id: 'defaulters', label: 'Defaulters (<75%)' },
          { id: 'results', label: 'Exam Results' },
        ]}
      />

      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 max-w-xl">
          <Select label="Class" placeholder="All Classes" value={classId} onChange={(e) => setClassId(e.target.value)} options={classes.map((c) => ({ value: c.id, label: c.name }))} />
          {tab === 'results' && (
            <Select label="Exam" value={examId} onChange={(e) => setExamId(e.target.value)} options={exams.map((e) => ({ value: e.id, label: e.name }))} />
          )}
        </div>
        <ErrorAlert message={error} onRetry={loadReport} />
        <DataTable loading={loading} data={rows} columns={columnsByTab[tab]} keyField="admission_no" />
      </Card>
    </div>
  );
}
