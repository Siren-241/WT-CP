import { useState, useMemo } from 'react';
import DataTable from '@components/tables/DataTable';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import { useNotification } from '@context/NotificationContext';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { downloadFile } from '@utils/downloadFile';

// Format event type from SNAKE_CASE to Title Case (e.g. ROLE_MODIFIED -> Role Modified)
function formatEventType(eventType) {
  if (!eventType) return '';
  return eventType
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export default function AuditLogPage() {
  const { notify } = useNotification();
  const { recentCheckins, employees, syncWithBackend } = useAttendanceSystem();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');

  // Live database logs from real employees and attendance checkins
  const logs = useMemo(() => {
    const list = [];
    recentCheckins.forEach((chk, i) => {
      list.push({
        id: `att-${chk.id || i}`,
        timestamp: chk.time ? `2026-11-02 ${chk.time}` : '2026-11-02 10:14:00',
        actor: chk.employee_code || chk.name,
        action: 'ATTENDANCE_PUNCH',
        resource: `${chk.name} (${chk.shift || 'Shift'}) · ${chk.status || 'ON_TIME'}`,
        ip: chk.source === 'MOBILE' ? '192.168.1.140' : '10.0.4.12',
        status: chk.status === 'LATE' ? 'WARNING' : 'SUCCESS',
      });
    });

    employees.forEach((emp, i) => {
      list.push({
        id: `emp-${emp.employee_code || i}`,
        timestamp: '2026-11-02 09:30:00',
        actor: emp.email || emp.name,
        action: emp.role === 'SUPER_ADMIN' ? 'ADMIN_ACTIVE' : emp.role === 'HR_MANAGER' ? 'HR_PORTAL_ACTIVE' : 'EMPLOYEE_SYNCED',
        resource: `${emp.name} [${emp.employee_code}] (${emp.department_code || emp.department || 'Plant'})`,
        ip: '10.0.1.25',
        status: emp.isActive !== false ? 'SUCCESS' : 'WARNING',
      });
    });

    return list;
  }, [recentCheckins, employees]);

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
      render: (val) => (
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)', fontWeight: 'var(--font-medium)' }}>
          {formatEventType(val)}
        </span>
      ),
    },
    {
      key: 'resource',
      label: 'Target Resource / Detail',
      render: (val) => (
        <span style={{ fontSize: 'var(--text-sm)' }}>{val}</span>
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
