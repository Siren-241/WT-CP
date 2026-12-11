import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Search } from 'lucide-react';
import attendanceService from '@api/attendanceService';
import exportService from '@api/exportService';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { downloadFile } from '@utils/downloadFile';
import { parseApiError } from '@utils/errorHandler';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import TablePagination from '@components/tables/TablePagination';
import './ExportPage.css';

const EMPTY_PAGINATION = { totalRecords: 0, currentPage: 1, totalPages: 0 };

function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatMinutes(value) {
  const minutes = Number(value) || 0;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function ExportPage() {
  const { departments } = useAttendanceSystem();
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    departmentCode: '',
    employeeCode: '',
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const now = new Date();
  const [summaryMonth, setSummaryMonth] = useState(now.getMonth() + 1);
  const [summaryYear, setSummaryYear] = useState(now.getFullYear());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    attendanceService.getRecords({ ...appliedFilters, page, limit })
      .then((result) => {
        if (cancelled) return;
        setRecords(result.data);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setRecords([]);
          setPagination(EMPTY_PAGINATION);
          setError(parseApiError(requestError));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [appliedFilters, page, limit]);

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  async function exportCsv() {
    setExporting(true);
    setError('');
    try {
      const csv = await attendanceService.exportRecordsCsv(appliedFilters);
      downloadFile(csv, 'attendance-records.csv', 'text/csv');
    } catch (requestError) {
      setError(parseApiError(requestError));
    } finally {
      setExporting(false);
    }
  }

  async function exportExcelSummary() {
    setExportingXlsx(true);
    setError('');
    try {
      await exportService.exportMonthlySummaryXlsx({
        month: summaryMonth,
        year: summaryYear,
        departmentCode: filters.departmentCode || undefined,
      });
    } catch (requestError) {
      setError(parseApiError(requestError));
    } finally {
      setExportingXlsx(false);
    }
  }

  return (
    <div className="export-page animate-fade-in">
      <div className="export-page__header">
        <div>
          <h1 className="page-title">Attendance Reporting &amp; Export</h1>
          <p className="page-subtitle">
            Search database attendance sessions and export all matching records.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={exportCsv}
          disabled={exporting}
          title="CSV includes all rows matching the active filters, across every page"
        >
          <Download size={16} /> {exporting ? 'Preparing CSV…' : 'Export all matching CSV'}
        </button>
      </div>

      <Card className="export-xlsx-card">
        <div className="export-xlsx-info">
          <h2>Monthly Payroll &amp; Attendance Summary (.xlsx)</h2>
          <p>
            Downloads a multi-sheet Excel workbook with per-employee present/half/absent days, paid &amp; unpaid leaves, regular/overtime hours, and calculated net salary.
          </p>
        </div>
        <div className="export-xlsx-controls">
          <label className="form-field">
            <span className="form-label">Month</span>
            <select
              className="form-input form-select"
              value={summaryMonth}
              onChange={(e) => setSummaryMonth(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  {new Date(2026, idx, 1).toLocaleDateString(undefined, { month: 'long' })}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span className="form-label">Year</span>
            <select
              className="form-input form-select"
              value={summaryYear}
              onChange={(e) => setSummaryYear(Number(e.target.value))}
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((yr) => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn--primary"
            onClick={exportExcelSummary}
            disabled={exportingXlsx}
          >
            <FileSpreadsheet size={16} />
            {exportingXlsx ? 'Generating Excel…' : 'Export Summarized Excel'}
          </button>
        </div>
      </Card>

      <Card className="export-filter-card">
        <form className="export-filters-grid" onSubmit={applyFilters}>
          <label className="form-field">
            <span className="form-label">From date</span>
            <input
              type="date"
              className="form-input font-mono"
              value={filters.startDate}
              onChange={(event) => setFilters({ ...filters, startDate: event.target.value })}
            />
          </label>
          <label className="form-field">
            <span className="form-label">To date</span>
            <input
              type="date"
              className="form-input font-mono"
              min={filters.startDate || undefined}
              value={filters.endDate}
              onChange={(event) => setFilters({ ...filters, endDate: event.target.value })}
            />
          </label>
          <label className="form-field">
            <span className="form-label">Department</span>
            <select
              className="form-input form-select"
              value={filters.departmentCode}
              onChange={(event) => setFilters({ ...filters, departmentCode: event.target.value })}
            >
              <option value="">All departments</option>
              {departments.map((department) => (
                <option key={department.department_code} value={department.department_code}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span className="form-label">Employee code</span>
            <div className="input-with-icon">
              <Search size={14} className="input-icon" />
              <input
                type="search"
                className="form-input has-icon"
                placeholder="e.g. EMP-9402"
                value={filters.employeeCode}
                onChange={(event) => setFilters({ ...filters, employeeCode: event.target.value })}
              />
            </div>
          </label>
          <button type="submit" className="btn btn--secondary">
            Apply filters
          </button>
        </form>
      </Card>

      {error && <p className="export-error" role="alert">{error}</p>}

      <Card padding="none">
        <div className="export-records-summary">
          <strong>{pagination.totalRecords}</strong> matching attendance records
          <span>CSV export includes every matching row, not only this page.</span>
        </div>
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Date</th>
                <th className="dt__th">Employee</th>
                <th className="dt__th">Department</th>
                <th className="dt__th">Check in</th>
                <th className="dt__th">Check out</th>
                <th className="dt__th">Regular</th>
                <th className="dt__th">Overtime</th>
                <th className="dt__th">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="dt__empty">Loading attendance records…</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={8} className="dt__empty">No attendance records match these filters.</td></tr>
              ) : records.map((record) => (
                <tr key={record.sessionId} className="dt__row">
                  <td className="dt__td font-mono">{record.attendanceDate}</td>
                  <td className="dt__td">
                    <strong>{[record.firstName, record.lastName].filter(Boolean).join(' ') || record.employeeCode}</strong>
                    <div className="export-record-code">{record.employeeCode}</div>
                  </td>
                  <td className="dt__td">{record.departmentCode || '—'}</td>
                  <td className="dt__td font-mono">{formatTime(record.checkInTime)}</td>
                  <td className="dt__td font-mono">{formatTime(record.checkOutTime)}</td>
                  <td className="dt__td">{formatMinutes(record.totalRegularMinutes)}</td>
                  <td className="dt__td">{formatMinutes(record.totalOvertimeMinutes)}</td>
                  <td className="dt__td">
                    <Badge
                      variant={
                        record.status === 'PRESENT' ? 'success'
                          : record.status === 'IN_PROGRESS' ? 'info'
                            : record.status === 'ABSENT' ? 'danger'
                              : record.status === 'ON_LEAVE' ? 'primary'
                                : 'warning'
                      }
                    >
                      {record.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={page}
          totalPages={pagination.totalPages}
          total={pagination.totalRecords}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
        />
      </Card>
    </div>
  );
}
