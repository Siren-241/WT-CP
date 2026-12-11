import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Edit2,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import attendanceService from '@api/attendanceService';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import { parseApiError } from '@utils/errorHandler';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import Modal from '@components/feedback/Modal';
import TablePagination from '@components/tables/TablePagination';
import './AttendanceManagementPage.css';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PRESENT', label: 'Present' },
  { value: 'HALF_DAY', label: 'Half Day' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'REQUIRES_HR_REVIEW', label: 'Requires HR Review' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'ON_LEAVE', label: 'On Leave' },
];

const EMPTY_PAGINATION = { totalRecords: 0, currentPage: 1, totalPages: 0 };

function formatMinutes(minutes) {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

function toLocalDateTimeInput(isoValue) {
  if (!isoValue) return '';
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatTimeShort(isoValue) {
  if (!isoValue) return '—';
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getStatusVariant(status) {
  switch (status) {
    case 'PRESENT':
      return 'success';
    case 'IN_PROGRESS':
      return 'info';
    case 'ABSENT':
    case 'REQUIRES_HR_REVIEW':
      return 'danger';
    case 'ON_LEAVE':
      return 'primary';
    case 'HALF_DAY':
      return 'warning';
    default:
      return 'default';
  }
}

function formatStatusLabel(status) {
  if (!status) return 'Unknown';
  return status
    .toLowerCase()
    .split('_')
    .map((w) => (w === 'hr' ? 'HR' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export default function AttendanceManagementPage() {
  const { departments, employees } = useAttendanceSystem();
  const { notify } = useNotification();

  // Filters & sorting
  const [quickView, setQuickView] = useState('ALL'); // ALL | REVIEW | HALF_DAY | IN_PROGRESS
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [departmentCode, setDepartmentCode] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('attendanceDate');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  // Records state
  const [records, setRecords] = useState([]);
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit / Review Modal
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    status: 'PRESENT',
    checkInTime: '',
    checkOutTime: '',
    totalRegularMinutes: 480,
    totalOvertimeMinutes: 0,
    needsHrReview: false,
    hrReviewReason: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Manual Entry Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeCode: '',
    date: new Date().toISOString().slice(0, 10),
    source: 'WEB',
    status: 'PRESENT',
    checkInTime: `${new Date().toISOString().slice(0, 10)}T08:00`,
    checkOutTime: `${new Date().toISOString().slice(0, 10)}T17:00`,
    hrReviewReason: '',
  });
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState('');

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedSearch(searchText.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(id);
  }, [searchText]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const effectiveStatus =
        quickView === 'HALF_DAY'
          ? 'HALF_DAY'
          : quickView === 'IN_PROGRESS'
            ? 'IN_PROGRESS'
            : statusFilter || undefined;

      const params = {
        page,
        limit,
        sortBy,
        sortOrder,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
        ...(departmentCode ? { departmentCode } : {}),
        ...(effectiveStatus ? { status: effectiveStatus } : {}),
        ...(quickView === 'REVIEW' ? { needsHrReview: 'true' } : {}),
      };

      const res = await attendanceService.getRecords(params);
      setRecords(res.data || []);
      setFlaggedCount(res.flaggedCount || 0);
      setPagination(res.pagination || EMPTY_PAGINATION);
    } catch (err) {
      setRecords([]);
      setPagination(EMPTY_PAGINATION);
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }, [
    quickView,
    statusFilter,
    page,
    limit,
    sortBy,
    sortOrder,
    debouncedSearch,
    startDate,
    endDate,
    departmentCode,
  ]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  function handleSort(columnKey) {
    if (sortBy === columnKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortOrder(columnKey === 'attendanceDate' || columnKey === 'checkInTime' ? 'desc' : 'asc');
    }
    setPage(1);
  }

  function renderSortIcon(columnKey) {
    if (sortBy !== columnKey) {
      return <ArrowUpDown size={12} className="att-sort-icon att-sort-icon--muted" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp size={12} className="att-sort-icon att-sort-icon--active" />
    ) : (
      <ArrowDown size={12} className="att-sort-icon att-sort-icon--active" />
    );
  }

  function resetAllFilters() {
    setQuickView('ALL');
    setSearchText('');
    setDebouncedSearch('');
    setStartDate('');
    setEndDate('');
    setDepartmentCode('');
    setStatusFilter('');
    setSortBy('attendanceDate');
    setSortOrder('desc');
    setPage(1);
  }

  function openEditModal(row) {
    setEditTarget(row);
    setEditError('');
    setEditForm({
      status: row.status || 'PRESENT',
      checkInTime: toLocalDateTimeInput(row.checkInTime),
      checkOutTime: toLocalDateTimeInput(row.checkOutTime),
      totalRegularMinutes: Number(row.totalRegularMinutes ?? 0),
      totalOvertimeMinutes: Number(row.totalOvertimeMinutes ?? 0),
      needsHrReview: Boolean(row.needsHrReview || row.status === 'REQUIRES_HR_REVIEW'),
      hrReviewReason: row.hrReviewReason || '',
    });
  }

  function applyQuickResolution(preset) {
    if (!editTarget) return;
    const reqMins = Number(editTarget.scheduledDurationMinutes) || 480;
    if (preset === 'OFFICIAL_DUTY') {
      setEditForm((prev) => ({
        ...prev,
        status: 'PRESENT',
        totalRegularMinutes: Math.max(Number(prev.totalRegularMinutes) || 0, reqMins),
        needsHrReview: false,
        hrReviewReason: prev.hrReviewReason || 'Approved: stepped out on official company duty',
      }));
    } else if (preset === 'CONFIRM_HALF_DAY') {
      setEditForm((prev) => ({
        ...prev,
        status: 'HALF_DAY',
        needsHrReview: false,
        hrReviewReason: prev.hrReviewReason || 'Verified half-day attendance by HR',
      }));
    }
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editTarget || savingEdit) return;
    setEditError('');

    if (editForm.checkInTime && editForm.checkOutTime) {
      if (new Date(editForm.checkOutTime) < new Date(editForm.checkInTime)) {
        setEditError('Check-out time cannot be earlier than check-in time.');
        return;
      }
    }

    setSavingEdit(true);
    try {
      await attendanceService.updateSession(editTarget.sessionId, {
        status: editForm.status,
        checkInTime: editForm.checkInTime ? new Date(editForm.checkInTime).toISOString() : undefined,
        checkOutTime: editForm.checkOutTime ? new Date(editForm.checkOutTime).toISOString() : null,
        totalRegularMinutes: Number(editForm.totalRegularMinutes) || 0,
        totalOvertimeMinutes: Number(editForm.totalOvertimeMinutes) || 0,
        needsHrReview: Boolean(editForm.needsHrReview),
        hrReviewReason: editForm.hrReviewReason.trim() || null,
      });

      notify.success('Attendance record updated.');
      setEditTarget(null);
      fetchRecords();
    } catch (err) {
      setEditError(parseApiError(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSaveManual(event) {
    event.preventDefault();
    if (savingManual) return;
    setManualError('');

    if (!manualForm.employeeCode) {
      setManualError('Please select an employee.');
      return;
    }
    if (manualForm.checkInTime && manualForm.checkOutTime) {
      if (new Date(manualForm.checkOutTime) < new Date(manualForm.checkInTime)) {
        setManualError('Check-out time cannot be earlier than check-in time.');
        return;
      }
    }

    setSavingManual(true);
    try {
      await attendanceService.recordManual({
        employeeCode: manualForm.employeeCode,
        date: manualForm.date,
        source: manualForm.source,
        status: manualForm.status,
        checkInTime: manualForm.checkInTime ? new Date(manualForm.checkInTime).toISOString() : undefined,
        checkOutTime: manualForm.checkOutTime ? new Date(manualForm.checkOutTime).toISOString() : undefined,
        hrReviewReason: manualForm.hrReviewReason.trim() || null,
      });
      notify.success('Attendance entry recorded.');
      setManualOpen(false);
      fetchRecords();
    } catch (err) {
      setManualError(parseApiError(err));
    } finally {
      setSavingManual(false);
    }
  }

  const hasActiveFilters =
    quickView !== 'ALL' || searchText || startDate || endDate || departmentCode || statusFilter;

  return (
    <div className="att-page animate-fade-in">
      <header className="att-header">
        <div>
          <h1 className="page-title">Attendance Records</h1>
          <p className="page-subtitle">
            Review short-hour shifts, approve official-duty adjustments, and manage daily logs.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            setManualError('');
            setManualForm((prev) => ({
              ...prev,
              employeeCode: prev.employeeCode || employees[0]?.employee_code || '',
            }));
            setManualOpen(true);
          }}
        >
          <Plus size={16} />
          Record Attendance
        </button>
      </header>

      {error && (
        <div className="att-error-banner" role="alert">
          {error}
        </div>
      )}

      <Card padding="none" className="att-records-card">
        {/* Top segmented bar + filter controls */}
        <div className="att-toolbar">
          <div className="att-toolbar__top">
            <div className="att-segmented" role="tablist" aria-label="Attendance views">
              <button
                type="button"
                role="tab"
                aria-selected={quickView === 'ALL'}
                className={`att-seg-btn ${quickView === 'ALL' ? 'att-seg-btn--active' : ''}`}
                onClick={() => {
                  setQuickView('ALL');
                  setPage(1);
                }}
              >
                All Records
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={quickView === 'REVIEW'}
                className={`att-seg-btn ${quickView === 'REVIEW' ? 'att-seg-btn--active' : ''}`}
                onClick={() => {
                  setQuickView('REVIEW');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                Needs Review
                {flaggedCount > 0 && <span className="att-badge-count">{flaggedCount}</span>}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={quickView === 'HALF_DAY'}
                className={`att-seg-btn ${quickView === 'HALF_DAY' ? 'att-seg-btn--active' : ''}`}
                onClick={() => {
                  setQuickView('HALF_DAY');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                Half Days
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={quickView === 'IN_PROGRESS'}
                className={`att-seg-btn ${quickView === 'IN_PROGRESS' ? 'att-seg-btn--active' : ''}`}
                onClick={() => {
                  setQuickView('IN_PROGRESS');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                Active
              </button>
            </div>

            <div className="att-toolbar__meta">
              <span className="att-record-count">
                <strong>{pagination.totalRecords}</strong> record{pagination.totalRecords === 1 ? '' : 's'}
              </span>
              {hasActiveFilters && (
                <button type="button" className="att-reset-link" onClick={resetAllFilters}>
                  <RotateCcw size={13} />
                  Clear filters
                </button>
              )}
            </div>
          </div>

          <div className="att-filters-row">
            <div className="att-search-wrap">
              <Search size={15} className="att-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="form-input att-search-input"
                placeholder="Search employee name, code, or dept..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                aria-label="Search employee"
              />
            </div>

            <input
              type="date"
              className="form-input font-mono att-filter-date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="From date"
              title="From date"
            />

            <input
              type="date"
              className="form-input font-mono att-filter-date"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="To date"
              title="To date"
            />

            <select
              className="form-input form-select att-filter-select"
              value={departmentCode}
              onChange={(e) => {
                setDepartmentCode(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by department"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.department_code} value={d.department_code}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              className="form-input form-select att-filter-select"
              value={
                quickView === 'HALF_DAY'
                  ? 'HALF_DAY'
                  : quickView === 'IN_PROGRESS'
                    ? 'IN_PROGRESS'
                    : statusFilter
              }
              disabled={quickView === 'HALF_DAY' || quickView === 'IN_PROGRESS'}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clean Data Table */}
        <div className="att-table-scroll">
          <table className="dt att-table">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">
                  <button type="button" className="att-sort-btn" onClick={() => handleSort('attendanceDate')}>
                    Date {renderSortIcon('attendanceDate')}
                  </button>
                </th>
                <th className="dt__th">
                  <button type="button" className="att-sort-btn" onClick={() => handleSort('employeeName')}>
                    Employee {renderSortIcon('employeeName')}
                  </button>
                </th>
                <th className="dt__th">
                  <button type="button" className="att-sort-btn" onClick={() => handleSort('departmentCode')}>
                    Dept &amp; Shift {renderSortIcon('departmentCode')}
                  </button>
                </th>
                <th className="dt__th">
                  <button type="button" className="att-sort-btn" onClick={() => handleSort('totalRegularMinutes')}>
                    Regular {renderSortIcon('totalRegularMinutes')}
                  </button>
                </th>
                <th className="dt__th">
                  <button type="button" className="att-sort-btn" onClick={() => handleSort('totalOvertimeMinutes')}>
                    Overtime {renderSortIcon('totalOvertimeMinutes')}
                  </button>
                </th>
                <th className="dt__th">
                  <button type="button" className="att-sort-btn" onClick={() => handleSort('status')}>
                    Status {renderSortIcon('status')}
                  </button>
                </th>
                <th className="dt__th">
                  <button type="button" className="att-sort-btn" onClick={() => handleSort('needsHrReview')}>
                    Review {renderSortIcon('needsHrReview')}
                  </button>
                </th>
                <th className="dt__th att-th-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="dt__empty">
                    Loading attendance records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={8} className="dt__empty">
                    No attendance records match the current filters.
                  </td>
                </tr>
              ) : (
                records.map((row) => {
                  const fullName =
                    [row.firstName, row.lastName].filter(Boolean).join(' ') || row.employeeCode;
                  const isFlagged = Boolean(
                    row.needsHrReview || row.status === 'REQUIRES_HR_REVIEW'
                  );
                  const overtimeMins = Number(row.totalOvertimeMinutes) || 0;
                  return (
                    <tr
                      key={row.sessionId}
                      className={`dt__row ${isFlagged ? 'att-row--flagged' : ''}`}
                    >
                      <td className="dt__td att-nowrap">
                        <div className="font-mono att-date-main">{row.attendanceDate}</div>
                        {Number(row.resumeCount) > 0 && (
                          <div className="att-sub-pill">Resumed {row.resumeCount}x</div>
                        )}
                      </td>
                      <td className="dt__td">
                        <div className="att-emp-name">{fullName}</div>
                        <div className="att-sub-meta font-mono">{row.employeeCode}</div>
                      </td>
                      <td className="dt__td">
                        <div className="att-dept-name">
                          {row.departmentName || row.departmentCode || '—'}
                        </div>
                        <div className="att-sub-meta">
                          {row.shiftName || 'Standard'}
                          {row.scheduledDurationMinutes
                            ? ` · ${formatMinutes(row.scheduledDurationMinutes)}`
                            : ''}
                        </div>
                      </td>
                      <td className="dt__td att-nowrap font-mono att-tabular">
                        {formatMinutes(row.totalRegularMinutes)}
                      </td>
                      <td className="dt__td att-nowrap font-mono att-tabular">
                        {overtimeMins > 0 ? formatMinutes(overtimeMins) : '—'}
                      </td>
                      <td className="dt__td att-nowrap">
                        <Badge variant={getStatusVariant(row.status)}>
                          {formatStatusLabel(row.status)}
                        </Badge>
                      </td>
                      <td className="dt__td">
                        {isFlagged ? (
                          <div className="att-review-cell" title={row.hrReviewReason || ''}>
                            <Badge variant="warning">Needs Review</Badge>
                            {row.hrReviewReason && (
                              <span className="att-review-reason">{row.hrReviewReason}</span>
                            )}
                          </div>
                        ) : row.hrReviewReason ? (
                          <span className="att-review-note-muted" title={row.hrReviewReason}>
                            {row.hrReviewReason}
                          </span>
                        ) : (
                          <span className="att-muted-dash">—</span>
                        )}
                      </td>
                      <td className="dt__td att-td-right">
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm att-edit-btn"
                          onClick={() => openEditModal(row)}
                        >
                          <Edit2 size={13} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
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

      {/* Update & HR Review Modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => {
          if (!savingEdit) setEditTarget(null);
        }}
        title="Update Attendance Record"
        size="lg"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setEditTarget(null)}
              disabled={savingEdit}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="hr-edit-attendance-form"
              className="btn btn--primary"
              disabled={savingEdit}
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        {editTarget && (
          <form id="hr-edit-attendance-form" className="att-modal-form" onSubmit={handleSaveEdit}>
            <div className="att-modal-summary">
              <div className="att-modal-summary__row">
                <strong>
                  {[editTarget.firstName, editTarget.lastName].filter(Boolean).join(' ') ||
                    editTarget.employeeCode}
                </strong>
                <span className="font-mono att-sub-meta">{editTarget.employeeCode}</span>
              </div>
              <div className="att-sub-meta">
                Date <strong className="font-mono">{editTarget.attendanceDate}</strong> ·{' '}
                {editTarget.departmentName || editTarget.departmentCode || 'No Department'} · Shift target{' '}
                {formatMinutes(editTarget.scheduledDurationMinutes || 480)} · Punches{' '}
                <span className="font-mono">
                  {formatTimeShort(editTarget.checkInTime)} –{' '}
                  {editTarget.checkOutTime ? formatTimeShort(editTarget.checkOutTime) : 'Active'}
                </span>
              </div>
            </div>

            {editTarget.hrReviewReason && (
              <div className="att-modal-alert">
                <AlertTriangle size={16} className="att-modal-alert__icon" />
                <span>{editTarget.hrReviewReason}</span>
              </div>
            )}

            <div className="att-quick-resolve">
              <span className="form-label">Quick Actions</span>
              <div className="att-quick-resolve__btns">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => applyQuickResolution('OFFICIAL_DUTY')}
                >
                  Approve Full Day (Official Duty)
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => applyQuickResolution('CONFIRM_HALF_DAY')}
                >
                  Confirm Half Day &amp; Clear Flag
                </button>
              </div>
            </div>

            <div className="att-modal-grid">
              <label className="form-field">
                <span className="form-label">Status</span>
                <select
                  className="form-input form-select"
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                >
                  {STATUS_OPTIONS.filter((o) => o.value).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field att-checkbox-field">
                <span className="form-label">HR Review Flag</span>
                <div className="att-checkbox-row">
                  <input
                    type="checkbox"
                    checked={editForm.needsHrReview}
                    onChange={(e) => setEditForm({ ...editForm, needsHrReview: e.target.checked })}
                  />
                  <span>Keep flagged for HR review</span>
                </div>
              </label>

              <label className="form-field">
                <span className="form-label">Check-In Time</span>
                <input
                  type="datetime-local"
                  className="form-input font-mono"
                  value={editForm.checkInTime}
                  onChange={(e) => setEditForm({ ...editForm, checkInTime: e.target.value })}
                />
              </label>

              <label className="form-field">
                <span className="form-label">Check-Out Time</span>
                <input
                  type="datetime-local"
                  className="form-input font-mono"
                  value={editForm.checkOutTime}
                  onChange={(e) => setEditForm({ ...editForm, checkOutTime: e.target.value })}
                />
              </label>

              <label className="form-field">
                <span className="form-label">
                  Regular Minutes ({formatMinutes(editForm.totalRegularMinutes)})
                </span>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  className="form-input font-mono"
                  value={editForm.totalRegularMinutes}
                  onChange={(e) =>
                    setEditForm({ ...editForm, totalRegularMinutes: e.target.value })
                  }
                />
              </label>

              <label className="form-field">
                <span className="form-label">
                  Overtime Minutes ({formatMinutes(editForm.totalOvertimeMinutes)})
                </span>
                <input
                  type="number"
                  min={0}
                  max={720}
                  className="form-input font-mono"
                  value={editForm.totalOvertimeMinutes}
                  onChange={(e) =>
                    setEditForm({ ...editForm, totalOvertimeMinutes: e.target.value })
                  }
                />
              </label>
            </div>

            <label className="form-field">
              <span className="form-label">HR Review Note</span>
              <textarea
                rows={2}
                className="form-input form-textarea"
                placeholder="Optional reason or official-duty remark..."
                value={editForm.hrReviewReason}
                onChange={(e) => setEditForm({ ...editForm, hrReviewReason: e.target.value })}
              />
            </label>

            {editError && (
              <div className="att-error-banner" role="alert">
                {editError}
              </div>
            )}
          </form>
        )}
      </Modal>

      {/* Manual Record Modal */}
      <Modal
        isOpen={manualOpen}
        onClose={() => {
          if (!savingManual) setManualOpen(false);
        }}
        title="Record Manual Attendance"
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setManualOpen(false)}
              disabled={savingManual}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="hr-manual-attendance-form"
              className="btn btn--primary"
              disabled={savingManual}
            >
              {savingManual ? 'Saving...' : 'Create Record'}
            </button>
          </>
        }
      >
        <form id="hr-manual-attendance-form" className="att-modal-form" onSubmit={handleSaveManual}>
          <div className="att-modal-grid">
            <label className="form-field">
              <span className="form-label">Employee</span>
              <select
                className="form-input form-select"
                value={manualForm.employeeCode}
                onChange={(e) => setManualForm({ ...manualForm, employeeCode: e.target.value })}
                required
              >
                <option value="">Select Employee...</option>
                {employees.map((emp) => (
                  <option key={emp.employee_code} value={emp.employee_code}>
                    {emp.name} ({emp.employee_code})
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Date</span>
              <input
                type="date"
                className="form-input font-mono"
                value={manualForm.date}
                onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span className="form-label">Channel</span>
              <select
                className="form-input form-select"
                value={manualForm.source}
                onChange={(e) => setManualForm({ ...manualForm, source: e.target.value })}
              >
                <option value="WEB">Web Portal</option>
                <option value="MOBILE">Mobile GPS</option>
                <option value="HARDWARE">Biometric Terminal</option>
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Status</span>
              <select
                className="form-input form-select"
                value={manualForm.status}
                onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
              >
                {STATUS_OPTIONS.filter((o) => o.value).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label">Check-In Time</span>
              <input
                type="datetime-local"
                className="form-input font-mono"
                value={manualForm.checkInTime}
                onChange={(e) => setManualForm({ ...manualForm, checkInTime: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span className="form-label">Check-Out Time</span>
              <input
                type="datetime-local"
                className="form-input font-mono"
                value={manualForm.checkOutTime}
                onChange={(e) => setManualForm({ ...manualForm, checkOutTime: e.target.value })}
              />
            </label>
          </div>

          <label className="form-field">
            <span className="form-label">Remarks (Optional)</span>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Field duty or missed terminal punch"
              value={manualForm.hrReviewReason}
              onChange={(e) => setManualForm({ ...manualForm, hrReviewReason: e.target.value })}
            />
          </label>

          {manualError && (
            <div className="att-error-banner" role="alert">
              {manualError}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
