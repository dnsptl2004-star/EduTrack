import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import api, { downloadFile, getErrorMessage } from '../../api/client';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Select from '../../components/Select';
import DataTable from '../../components/DataTable';
import Badge from '../../components/Badge';
import ErrorAlert from '../../components/ErrorAlert';

export default function AdminMarks() {
  const { showToast } = useToast();
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/exams'), api.get('/academics/classes')])
      .then(([e, c]) => {
        const list = e.data.data || [];
        setExams(list);
        setClasses(c.data.data || []);
        if (list.length) setSelectedExam(String(list[0].id));
      })
      .catch(() => {});
  }, []);

  const loadResults = useCallback(async () => {
    if (!selectedExam) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/exams/${selectedExam}/results`, {
        params: selectedClass ? { classId: selectedClass } : {},
      });
      setResults(res.data.data.results || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedExam, selectedClass]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  async function handleExportCsv() {
    try {
      const q = selectedClass ? `?classId=${selectedClass}` : '';
      await downloadFile(`/exams/${selectedExam}/results.csv${q}`, `exam-${selectedExam}-results.csv`);
      showToast('CSV exported');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Marks & Results Overview</h2>
          <p className="text-sm text-slate-500">Grades, pass/fail standing, class ranks, and CSV export</p>
        </div>
        {selectedExam && (
          <Button variant="secondary" onClick={handleExportCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        )}
      </div>

      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 max-w-xl">
          <Select label="Examination" value={selectedExam} onChange={(e) => setSelectedExam(e.target.value)} options={exams.map((e) => ({ value: e.id, label: e.name }))} />
          <Select label="Filter by Class" placeholder="All Classes" value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} options={classes.map((c) => ({ value: c.id, label: c.name }))} />
        </div>
        <ErrorAlert message={error} onRetry={loadResults} />
        <DataTable
          loading={loading}
          data={results}
          keyField="student_id"
          columns={[
            { key: 'rank', label: 'Rank', render: (r) => (r.rank ? `#${r.rank}` : '-') },
            { key: 'admission_no', label: 'Adm No' },
            { key: 'full_name', label: 'Student' },
            { key: 'class', label: 'Class', render: (r) => `${r.class_name} - ${r.section_name}` },
            { key: 'score', label: 'Marks', render: (r) => `${r.totalObtained} / ${r.totalMax}` },
            { key: 'percentage', label: '%', render: (r) => `${r.percentage}%` },
            { key: 'grade', label: 'Grade', render: (r) => <Badge color="blue">{r.grade}</Badge> },
            { key: 'result', label: 'Status', render: (r) => <Badge color={r.result === 'PASS' ? 'green' : 'red'}>{r.result}</Badge> },
          ]}
        />
      </Card>
    </div>
  );
}
