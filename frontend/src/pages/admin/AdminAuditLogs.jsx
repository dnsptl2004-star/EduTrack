import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { formatDateTime } from '../../utils/format';
import Card from '../../components/Card';
import FormInput from '../../components/FormInput';
import DataTable from '../../components/DataTable';
import Badge from '../../components/Badge';
import ErrorAlert from '../../components/ErrorAlert';

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/audit-logs', { params: { search, page, limit: 15 } });
      setLogs(res.data.data.items || []);
      setPagination(res.data.data.pagination);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Audit Logs</h2>
        <p className="text-sm text-slate-500">Security and academic change history (failed logins, marks, attendance, users)</p>
      </div>

      <Card>
        <div className="mb-4 max-w-sm">
          <FormInput
            placeholder="Search action, entity, or user email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <ErrorAlert message={error} onRetry={load} />
        <DataTable
          loading={loading}
          data={logs}
          pagination={pagination}
          onPageChange={setPage}
          columns={[
            { key: 'created_at', label: 'Timestamp', render: (r) => formatDateTime(r.created_at) },
            { key: 'action', label: 'Action', render: (r) => <Badge color={r.action.includes('FAILED') ? 'red' : 'blue'}>{r.action}</Badge> },
            { key: 'user_email', label: 'Actor', render: (r) => r.user_email || 'Anonymous' },
            { key: 'entity_type', label: 'Entity', render: (r) => `${r.entity_type}${r.entity_id ? ` #${r.entity_id}` : ''}` },
            { key: 'ip_address', label: 'IP Address' },
            { key: 'details', label: 'Details', render: (r) => <span className="text-xs font-mono text-slate-500">{typeof r.details === 'string' ? r.details : JSON.stringify(r.details)}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
