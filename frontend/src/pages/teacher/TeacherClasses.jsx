import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import Card from '../../components/Card';
import DataTable from '../../components/DataTable';
import Badge from '../../components/Badge';
import ErrorAlert from '../../components/ErrorAlert';

export default function TeacherClasses() {
  const [assignments, setAssignments] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedSection, setSelectedSection] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAssignments() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/teachers/assignments');
      const list = res.data.data || [];
      setAssignments(list);
      if (list.length) setSelectedSection(String(list[0].section_id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssignments();
  }, []);

  useEffect(() => {
    if (!selectedSection) return;
    api
      .get('/students', { params: { sectionId: selectedSection, limit: 100 } })
      .then((res) => setStudents(res.data.data.items || []))
      .catch(() => {});
  }, [selectedSection]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">My Assigned Classes & Subjects</h2>
        <p className="text-sm text-slate-500">Click any class row to inspect its student roster</p>
      </div>

      <ErrorAlert message={error} onRetry={loadAssignments} />

      <Card title="Teaching Allocations">
        <DataTable
          loading={loading}
          data={assignments}
          columns={[
            { key: 'class_name', label: 'Class' },
            { key: 'section_name', label: 'Section' },
            { key: 'subject_code', label: 'Code' },
            { key: 'subject_name', label: 'Subject' },
            { key: 'student_count', label: 'Students', render: (r) => <Badge color="blue">{r.student_count}</Badge> },
            {
              key: 'view',
              label: 'Roster',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => setSelectedSection(String(r.section_id))}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  View Students
                </button>
              ),
            },
          ]}
        />
      </Card>

      {selectedSection && (
        <Card title="Section Student Roster">
          <DataTable
            data={students}
            columns={[
              { key: 'roll_no', label: 'Roll No' },
              { key: 'admission_no', label: 'Admission No' },
              { key: 'full_name', label: 'Student Name' },
              { key: 'email', label: 'Email' },
              { key: 'gender', label: 'Gender' },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
