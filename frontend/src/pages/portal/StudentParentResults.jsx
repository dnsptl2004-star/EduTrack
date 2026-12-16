import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import api, { downloadFile, getErrorMessage } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Select from '../../components/Select';
import DataTable from '../../components/DataTable';
import Badge from '../../components/Badge';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import ErrorAlert from '../../components/ErrorAlert';

export default function StudentParentResults() {
  const { user, selectedChildId } = useAuth();
  const { showToast } = useToast();
  const studentId = user?.role === 'parent' ? selectedChildId : user?.student?.id;

  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState('');
  const [resultData, setResultData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/exams').then((res) => {
      const list = res.data.data || [];
      setExams(list);
      if (list.length) setExamId(String(list[0].id));
    }).catch(() => {});
  }, []);

  const loadResult = useCallback(async () => {
    if (!examId || !studentId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/exams/${examId}/student/${studentId}/result`);
      setResultData(res.data.data);
    } catch (err) {
      setResultData(null);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [examId, studentId]);

  useEffect(() => {
    loadResult();
  }, [loadResult]);

  async function handleDownloadPdf() {
    try {
      await downloadFile(
        `/exams/${examId}/student/${studentId}/report-card.pdf`,
        `report-card-exam-${examId}.pdf`
      );
      showToast('Report card downloaded');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Examination Results</h2>
          <p className="text-sm text-slate-500">Subject-wise grades, class rank, and official PDF report card</p>
        </div>
        {resultData && (
          <Button onClick={handleDownloadPdf}>
            <Download className="h-4 w-4" /> Download Report Card PDF
          </Button>
        )}
      </div>

      <div className="max-w-xs">
        <Select
          label="Select Examination"
          value={examId}
          onChange={(e) => setExamId(e.target.value)}
          options={exams.map((e) => ({ value: e.id, label: e.name }))}
        />
      </div>

      <ErrorAlert message={error} onRetry={loadResult} />

      {loading ? <Loader /> : !resultData ? <EmptyState title="No results available" /> : (
        <Card
          title={resultData.exam.name}
          subtitle={`Total: ${resultData.result.totalObtained}/${resultData.result.totalMax} (${resultData.result.percentage}%) | Grade: ${resultData.result.grade} | Class Rank: ${resultData.result.rank ? `#${resultData.result.rank}` : 'N/A'}`}
          actions={
            <Badge color={resultData.result.result === 'PASS' ? 'green' : 'red'}>
              {resultData.result.result}
            </Badge>
          }
        >
          <DataTable
            data={resultData.result.subjects}
            keyField="subject_id"
            columns={[
              { key: 'subject_code', label: 'Code' },
              { key: 'subject_name', label: 'Subject' },
              { key: 'max_marks', label: 'Max' },
              { key: 'pass_marks', label: 'Pass' },
              { key: 'marks_obtained', label: 'Obtained' },
              { key: 'grade', label: 'Grade', render: (r) => <Badge color="blue">{r.grade}</Badge> },
              { key: 'status', label: 'Status', render: (r) => <Badge color={r.status === 'PASS' ? 'green' : 'red'}>{r.status}</Badge> },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
