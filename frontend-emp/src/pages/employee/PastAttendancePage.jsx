import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Download, FunnelSimple } from '@phosphor-icons/react';
import { useAuth } from '@auth/useAuth';
import { useToast } from '@context/toastState';
import attendanceService, { getLocalSessionCache } from '@api/attendanceService';
import { ATTENDANCE_STATUS_META } from '@config/roles';
import { buildCsvContent, downloadBlob } from '@utils/csv';
import {
  formatDate,
  formatDuration,
  formatSourceLabel,
  formatTime,
  toISODate,
} from '@utils/formatters';
import { parseApiError } from '@utils/errorHandler';
import Button from '@components/Button';
import Badge from '@components/Badge';
import Banner from '@components/Banner';
import DataTable from '@components/DataTable';
import { Input, Select } from '@components/FormControls';
import './PastAttendancePage.css';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PRESENT', label: 'Present' },
  { value: 'HALF_DAY', label: 'Half Day' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'ON_LEAVE', label: 'On Leave' },
  { value: 'IN_PROGRESS', label: 'Active Shift' },
  { value: 'REQUIRES_HR_REVIEW', label: 'Needs Review' },
];

function getDefaultRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return { startDate: toISODate(start), endDate: toISODate(now) };
}

export default function PastAttendancePage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const employeeCode = user?.employeeCode || '';
  const defaults = useMemo(() => getDefaultRange(), []);

  const [draft, setDraft] = useState({
    startDate: defaults.startDate,
    endDate: defaults.endDate,
    status: 'ALL',
  });
  const [applied, setApplied] = useState({
    startDate: defaults.startDate,
    endDate: defaults.endDate,
    status: 'ALL',
  });
  const [page, setPage] = useState(1);
  const limit = 15;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restrictedNotice, setRestrictedNotice] = useState('');
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({
    totalRecords: 0,
    currentPage: 1,
    totalPages: 0,
  });
  const [exporting, setExporting] = useState(false);

  const loadRecords = useCallback(async () => {
    if (!employeeCode) return;
    setLoading(true);
    setError('');
    setRestrictedNotice('');

    try {
      const res = await attendanceService.getRecords({
        employeeCode,
        startDate: applied.startDate,
        endDate: applied.endDate,
        page,
        limit,
      });

      if (res.restricted) {
        setRestrictedNotice(
          'Server endpoint GET /attendance/records currently restricts employee tokens (403). Showing recent punches and locally recorded sessions.'
        );
        const recent = await attendanceService.getRecentForEmployee(employeeCode).catch(() => []);
        const cached = getLocalSessionCache(employeeCode);
        const byId = new Map();
        [...cached, ...recent].forEach((r) => {
          if (r?.sessionId) byId.set(r.sessionId, r);
        });
        const merged = [...byId.values()].filter((r) => {
          const d = r.attendanceDate || toISODate(new Date(r.checkInTime || 0));
          return (!applied.startDate || d >= applied.startDate) && (!applied.endDate || d <= applied.endDate);
        });
        setRecords(merged);
        setPagination({
          totalRecords: merged.length,
          currentPage: 1,
          totalPages: Math.max(1, Math.ceil(merged.length / limit)),
        });
      } else {
        setRecords(res.data);
        setPagination(res.pagination);
      }
    } catch (err) {
      setError(parseApiError(err));
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [employeeCode, applied.startDate, applied.endDate, page]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const visibleRecords = useMemo(() => {
    if (applied.status === 'ALL') return records;
    return records.filter((r) => String(r.status || '').toUpperCase() === applied.status);
  }, [records, applied.status]);

  const summary = useMemo(() => {
    let present = 0;
    let halfDay = 0;
    let absent = 0;
    let leave = 0;
    let regularMins = 0;
    let otMins = 0;

    for (const r of visibleRecords) {
      const st = String(r.status || '').toUpperCase();
      if (st === 'PRESENT') present += 1;
      else if (st === 'HALF_DAY') halfDay += 1;
      else if (st === 'ABSENT') absent += 1;
      else if (st === 'ON_LEAVE') leave += 1;
      regularMins += Number(r.totalRegularMinutes ?? 0);
      otMins += Number(r.totalOvertimeMinutes ?? 0);
    }

    return { present, halfDay, absent, leave, regularMins, otMins };
  }, [visibleRecords]);

  function handleApplyFilters(e) {
    e.preventDefault();
    if (draft.startDate && draft.endDate && draft.startDate > draft.endDate) {
      notify.error('Start date must be on or before end date.');
      return;
    }
    setPage(1);
    setApplied({ ...draft });
  }

  async function handleExportCsv() {
    setExporting(true);
    const filename = `attendance_${employeeCode}_${applied.startDate}_to_${applied.endDate}.csv`;
    try {
      if (applied.status === 'ALL' && !restrictedNotice) {
        const blob = await attendanceService.exportRecordsCsv({
          employeeCode,
          startDate: applied.startDate,
          endDate: applied.endDate,
        });
        downloadBlob(blob, filename, 'text/csv;charset=utf-8;');
        notify.success(`Exported ${filename}`);
        return;
      }
      throw new Error('Use client CSV generation for filtered or restricted datasets');
    } catch {
      const headers = [
        'Date',
        'Employee Code',
        'Shift',
        'Check-In',
        'Check-Out',
        'Source',
        'Regular Duration',
        'Overtime Duration',
        'Status',
      ];
      const rows = visibleRecords.map((r) => [
        r.attendanceDate || '-',
        r.employeeCode || employeeCode,
        r.shift || user?.shiftName || '-',
        r.checkInTime ? formatTime(r.checkInTime) : '-',
        r.checkOutTime ? formatTime(r.checkOutTime) : r.status === 'IN_PROGRESS' ? 'Active' : '-',
        formatSourceLabel(r.source),
        formatDuration(r.totalRegularMinutes),
        formatDuration(r.totalOvertimeMinutes),
        ATTENDANCE_STATUS_META[r.status]?.label || r.status,
      ]);
      const csv = buildCsvContent(headers, rows);
      downloadBlob(csv, filename, 'text/csv;charset=utf-8;');
      notify.success(`Exported ${filename}`);
    } finally {
      setExporting(false);
    }
  }

  const columns = [
    {
      key: 'attendanceDate',
      label: 'Date',
      render: (val) => <span className="tabular-nums">{formatDate(val)}</span>,
    },
    {
      key: 'shift',
      label: 'Shift',
      render: (val) => val || user?.shiftName || 'Assigned Shift',
    },
    {
      key: 'checkInTime',
      label: 'Check-In',
      render: (val) => <span className="mono">{formatTime(val)}</span>,
    },
    {
      key: 'checkOutTime',
      label: 'Check-Out',
      render: (val, row) => (
        <span className="mono">
          {val ? formatTime(val) : row.status === 'IN_PROGRESS' ? 'Active' : '-'}
        </span>
      ),
    },
    {
      key: 'source',
      label: 'Source',
      render: (val) => <Badge tone="neutral">{formatSourceLabel(val)}</Badge>,
    },
    {
      key: 'totalRegularMinutes',
      label: 'Regular',
      align: 'right',
      render: (val) => <span className="tabular-nums">{formatDuration(val)}</span>,
    },
    {
      key: 'totalOvertimeMinutes',
      label: 'Overtime',
      align: 'right',
      render: (val) => <span className="tabular-nums">{formatDuration(val)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => {
        const meta = ATTENDANCE_STATUS_META[val] || { label: val || 'Unknown', tone: 'neutral' };
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
  ];

  return (
    <div className="att-stack">
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-header__title">Past Attendance</h1>
          <p className="page-header__subtitle">
            Review your recorded shift sessions, hours worked, and export attendance logs.
          </p>
        </div>
        <div className="page-header__actions">
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            loading={exporting}
            disabled={loading || visibleRecords.length === 0}
          >
            <Download size={18} aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </header>

      <form className="panel att-filters" onSubmit={handleApplyFilters}>
        <Input
          id="att-start-date"
          label="Start Date"
          type="date"
          value={draft.startDate}
          onChange={(e) => setDraft((p) => ({ ...p, startDate: e.target.value }))}
        />
        <Input
          id="att-end-date"
          label="End Date"
          type="date"
          min={draft.startDate || undefined}
          value={draft.endDate}
          onChange={(e) => setDraft((p) => ({ ...p, endDate: e.target.value }))}
        />
        <Select
          id="att-status-filter"
          label="Status"
          options={STATUS_OPTIONS}
          value={draft.status}
          onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value }))}
        />
        <Button type="submit">
          <FunnelSimple size={18} aria-hidden="true" />
          Apply Filters
        </Button>
      </form>

      {restrictedNotice && <Banner tone="info">{restrictedNotice}</Banner>}

      {error && (
        <Banner
          tone="danger"
          title="Could not load attendance records"
          action={
            <Button variant="secondary" size="sm" onClick={loadRecords}>
              Retry
            </Button>
          }
        >
          {error}
        </Banner>
      )}

      <section className="att-summary-strip" aria-label="Filtered attendance summary">
        <div className="att-summary-cell">
          <span className="att-summary-cell__label">Present Days</span>
          <span className="att-summary-cell__value tabular-nums">{summary.present}</span>
        </div>
        <div className="att-summary-cell">
          <span className="att-summary-cell__label">Half-Days</span>
          <span className="att-summary-cell__value tabular-nums">{summary.halfDay}</span>
        </div>
        <div className="att-summary-cell">
          <span className="att-summary-cell__label">Absences</span>
          <span className="att-summary-cell__value tabular-nums">{summary.absent}</span>
        </div>
        <div className="att-summary-cell">
          <span className="att-summary-cell__label">Leaves</span>
          <span className="att-summary-cell__value tabular-nums">{summary.leave}</span>
        </div>
        <div className="att-summary-cell">
          <span className="att-summary-cell__label">Total Regular</span>
          <span className="att-summary-cell__value tabular-nums">
            {formatDuration(summary.regularMins)}
          </span>
        </div>
        <div className="att-summary-cell">
          <span className="att-summary-cell__label">Total Overtime</span>
          <span className="att-summary-cell__value tabular-nums">
            {formatDuration(summary.otMins)}
          </span>
        </div>
      </section>

      <DataTable
        columns={columns}
        data={visibleRecords}
        loading={loading}
        emptyIcon={<CalendarCheck size={22} />}
        emptyTitle="No attendance records for this range"
        emptyDescription="Select a wider date range or clear the status filter to inspect earlier shifts."
        pagination={
          visibleRecords.length > 0
            ? {
                ...pagination,
                onPageChange: (nextPage) => setPage(nextPage),
              }
            : null
        }
      />
    </div>
  );
}
