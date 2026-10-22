import { useState } from 'react';
import DataTable from '@components/tables/DataTable';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import { useNotification } from '@context/NotificationContext';
import { downloadFile } from '@utils/downloadFile';

const SAMPLE_LOGS = [
  { id: 'log-101', timestamp: '2026-10-20 11:42:15', actor: 'alex.admin@enterprise.internal', action: 'ROLE_MODIFIED', resource: 'User: david.hr (Promoted)', ip: '192.168.1.104', status: 'SUCCESS' },
  { id: 'log-102', timestamp: '2026-10-20 11:30:20', actor: 'sarah.hr@enterprise.internal', action: 'EMPLOYEE_CREATED', resource: 'Employee: #EMP-8941', ip: '10.0.4.12', status: 'SUCCESS' },
  { id: 'log-103', timestamp: '2026-10-20 10:14:02', actor: 'alex.admin@enterprise.internal', action: 'AUTH_LOGIN', resource: 'Portal Session Start', ip: '192.168.1.104', status: 'SUCCESS' },
  { id: 'log-104', timestamp: '2026-10-20 09:55:18', actor: 'anonymous@185.220.101.4', action: 'AUTH_FAILED', resource: 'Invalid Credentials (3 attempts)', ip: '185.220.101.4', status: 'FAILURE' },
  { id: 'log-105', timestamp: '2026-10-19 17:10:44', actor: 'sarah.hr@enterprise.internal', action: 'SHIFT_ASSIGNED', resource: 'Shift: Morning Ops (4 employees)', ip: '10.0.4.12', status: 'SUCCESS' },
  { id: 'log-106', timestamp: '2026-10-19 16:30:00', actor: 'david.hr@enterprise.internal', action: 'REPORT_EXPORTED', resource: 'Employee Master CSV', ip: '10.0.4.19', status: 'SUCCESS' },
  { id: 'log-107', timestamp: '2026-10-19 14:15:33', actor: 'alex.admin@enterprise.internal', action: 'SETTINGS_UPDATED', resource: 'Enforced MFA Policy', ip: '192.168.1.104', status: 'SUCCESS' },
  { id: 'log-108', timestamp: '2026-10-18 11:22:10', actor: 'elena.admin@enterprise.internal', action: 'DEPARTMENT_DELETED', resource: 'Department: QA Deprecated', ip: '192.168.1.110', status: 'SUCCESS' },
];

export default function AuditLogPage() {
  const { notify } = useNotification();
  const [logs] = useState(SAMPLE_LOGS);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.actor.toLowerCase().includes(search.toLowerCase()) ||
      log.resource.toLowerCase().includes(search.toLowerCase()) ||
      log.ip.includes(search);
    const matchesAction = actionFilter ? log.action.includes(actionFilter) : true;
    return matchesSearch && matchesAction;
  });

  const handleExportLogs = () => {
    const csvContent = [
      'Timestamp,Actor,Action,Resource,IP,Status',
      ...filteredLogs.map(
        (l) => `"${l.timestamp}","${l.actor}","${l.action}","${l.resource}","${l.ip}","${l.status}"`
      ),
    ].join('\n');

    downloadFile(csvContent, `audit-logs-${Date.now()}.csv`, 'text/csv');
    notify.success('Audit log report exported to CSV');
  };

  const handleRefresh = () => {
    notify.info('Audit log records synced with server');
  };

  const columns = [
    {
      key: 'timestamp',
      label: 'Timestamp',
      render: (val) => (
        <span style={{ fontSize: 'var(--text-xs)', fontFamily: 'monospace', color: 'var(--color-text-secondary)' }}>
          {val}
        </span>
      ),
    },
    {
      key: 'actor',
      label: 'Actor / User',
      render: (val) => (
        <span style={{ fontWeight: 'var(--font-medium)' }}>
          {val}
        </span>
      ),
    },
    {
      key: 'action',
      label: 'Event Type',
      render: (val) => {
        let variant = 'info';
        if (val.includes('FAILED')) variant = 'danger';
        else if (val.includes('DELETED')) variant = 'warning';
        else if (val.includes('CREATED') || val.includes('LOGIN')) variant = 'success';
        return <Badge variant={variant}>{val}</Badge>;
      },
    },
    {
      key: 'resource',
      label: 'Target Resource / Detail',
      render: (val) => (
        <span style={{ fontSize: 'var(--text-sm)' }}>{val}</span>
      ),
    },
    {
      key: 'ip',
      label: 'Source IP',
      render: (val) => (
        <code style={{ fontSize: 'var(--text-xs)', background: 'var(--color-bg)', padding: '2px 6px', borderRadius: '4px' }}>
          {val}
        </code>
      ),
    },
    {
      key: 'status',
      label: 'Outcome',
      render: (val) => (
        <Badge variant={val === 'SUCCESS' ? 'success' : 'danger'}>
          {val}
        </Badge>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
        <div>
          <h1 className="page-title">Security & Audit Logs</h1>
          <p className="page-subtitle">Immutable timeline of authentication events, authorization changes, and administrative actions</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <button className="btn btn--secondary" onClick={handleRefresh}>
            ↻ Sync
          </button>
          <button className="btn btn--primary" onClick={handleExportLogs}>
            ⬇ Export Audit Log
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by actor email, IP address, or target..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: '340px' }}
        />
        <select
          className="form-input form-select"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          style={{ maxWidth: '200px' }}
        >
          <option value="">All Action Types</option>
          <option value="AUTH">Authentication Events</option>
          <option value="ROLE">Role & Access Changes</option>
          <option value="EMPLOYEE">Employee Actions</option>
          <option value="SHIFT">Shift Scheduling</option>
          <option value="SETTINGS">Settings Changes</option>
        </select>
      </div>

      <Card padding="none">
        <DataTable
          columns={columns}
          data={filteredLogs}
          emptyMessage="No audit log entries found matching criteria."
        />
      </Card>
    </div>
  );
}
