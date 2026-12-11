import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import { useAuth } from '@auth/useAuth';
import { useToast } from '@context/toastState';
import attendanceService, {
  getLocalLeaveCache,
  getLocalSessionCache,
  removeLocalLeaveCache,
  saveLocalLeaveCache,
} from '@api/attendanceService';
import calendarService from '@api/calendarService';
import { ATTENDANCE_STATUS_META, LEAVE_TYPES } from '@config/roles';
import { formatDate, formatDuration, formatTime, toISODate } from '@utils/formatters';
import { parseApiError } from '@utils/errorHandler';
import { cn } from '@utils/classNames';
import Button from '@components/Button';
import Badge from '@components/Badge';
import Banner from '@components/Banner';
import ConfirmDialog from '@components/ConfirmDialog';
import DataTable from '@components/DataTable';
import Modal from '@components/Modal';
import { Input, Select, Textarea } from '@components/FormControls';
import './LeavesPage.css';

function inclusiveDayCount(startDate, endDate) {
  if (!startDate || !endDate || endDate < startDate) return 0;
  const s = new Date(`${startDate}T00:00:00Z`);
  const e = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

function getMonthGrid(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  return [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: totalDays }, (_, idx) => idx + 1),
  ];
}

const LEAVE_STATUS_TONE = {
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
};

export default function LeavesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const employeeCode = user?.employeeCode || '';

  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => toISODate());

  const [loading, setLoading] = useState(true);
  const [accessNotice, setAccessNotice] = useState('');
  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);

  // Request Leave Modal
  const [requestOpen, setRequestOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'ANNUAL',
    startDate: toISODate(),
    endDate: toISODate(),
    reason: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Cancel Request
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const dayButtonsRef = useRef({});

  const loadData = useCallback(async () => {
    if (!employeeCode) return;
    setLoading(true);
    setAccessNotice('');

    const year = month.getFullYear();
    const monthNum = month.getMonth() + 1;
    const pad = (n) => String(n).padStart(2, '0');
    const lastDay = new Date(year, monthNum, 0).getDate();
    const monthStart = `${year}-${pad(monthNum)}-01`;
    const monthEnd = `${year}-${pad(monthNum)}-${pad(lastDay)}`;

    try {
      const [leavesRes, holidaysRes, recordsRes] = await Promise.all([
        attendanceService.getLeaves({ employeeCode, page: 1, limit: 100 }),
        calendarService.getHolidays(year, monthNum),
        attendanceService.getRecords({
          employeeCode,
          startDate: monthStart,
          endDate: monthEnd,
          page: 1,
          limit: 100,
        }),
      ]);

      const notices = [];
      let mergedLeaves = [];
      if (leavesRes.restricted) {
        notices.push('leave history/requests');
        mergedLeaves = getLocalLeaveCache(employeeCode);
      } else {
        const remote = leavesRes.data;
        const localPending = getLocalLeaveCache(employeeCode).filter(
          (l) => !remote.some((r) => r.id === l.id)
        );
        mergedLeaves = [...localPending, ...remote];
      }
      setLeaves(mergedLeaves);

      if (holidaysRes.restricted) {
        notices.push('national/factory holidays');
      }
      setHolidays(holidaysRes.data);

      let monthRecords = [];
      if (recordsRes.restricted) {
        const recent = await attendanceService.getRecentForEmployee(employeeCode).catch(() => []);
        const cached = getLocalSessionCache(employeeCode);
        const byDate = new Map();
        [...recent, ...cached].forEach((rec) => {
          const d = rec?.attendanceDate || (rec?.checkInTime ? toISODate(new Date(rec.checkInTime)) : '');
          if (d >= monthStart && d <= monthEnd) {
            byDate.set(d, rec);
          }
        });
        monthRecords = [...byDate.values()];
      } else {
        monthRecords = recordsRes.data;
      }
      setAttendanceRecords(monthRecords);

      if (notices.length > 0) {
        setAccessNotice(
          `Backend permission note: ${notices.join(' and ')} currently return 403 for employee tokens; showing generated Sundays and locally queued requests.`
        );
      }
    } catch (err) {
      notify.error(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }, [employeeCode, month, notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Summaries
  const statusCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const l of leaves) {
      const st = String(l.status || 'APPROVED').toUpperCase();
      if (st === 'PENDING') pending += 1;
      else if (st === 'REJECTED') rejected += 1;
      else if (st === 'APPROVED') approved += 1;
    }
    return { pending, approved, rejected };
  }, [leaves]);

  const typeDays = useMemo(() => {
    const totals = { ANNUAL: 0, CASUAL: 0, SICK: 0, UNPAID: 0 };
    for (const l of leaves) {
      const st = String(l.status || 'APPROVED').toUpperCase();
      if (st === 'REJECTED' || st === 'CANCELLED') continue;
      const t = String(l.leaveType || '').toUpperCase();
      if (t in totals) {
        totals[t] += inclusiveDayCount(l.startDate, l.endDate);
      }
    }
    return totals;
  }, [leaves]);

  const calendarDays = useMemo(() => getMonthGrid(month), [month]);
  const todayIso = toISODate();
  const monthLabel = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  function moveMonth(delta) {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    setMonth(next);
    setSelectedDate(toISODate(next));
  }

  function validateLeaveForm() {
    const errs = {};
    if (!leaveForm.startDate) errs.startDate = 'Start date is required.';
    if (!leaveForm.endDate) errs.endDate = 'End date is required.';
    if (leaveForm.startDate && leaveForm.endDate && leaveForm.endDate < leaveForm.startDate) {
      errs.endDate = 'End date cannot be earlier than start date.';
    }
    if (!leaveForm.reason.trim()) {
      errs.reason = 'Provide a brief reason for your leave request.';
    }
    return errs;
  }

  async function handleSubmitLeave(event) {
    event.preventDefault();
    const errs = validateLeaveForm();
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const created = await attendanceService.createLeave({
        employeeCode,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        leaveType: leaveForm.leaveType,
        reason: leaveForm.reason.trim(),
      });
      saveLocalLeaveCache(employeeCode, {
        ...created,
        status: created.status || 'PENDING',
        reason: created.reason || leaveForm.reason.trim(),
      });
      notify.success('Leave request submitted.');
      setRequestOpen(false);
      setLeaveForm({
        leaveType: 'ANNUAL',
        startDate: toISODate(),
        endDate: toISODate(),
        reason: '',
      });
      loadData();
    } catch (error) {
      const status = error?.response?.status;
      if (status === 409) {
        setSubmitError(
          'These dates overlap with an existing leave record or scheduled holiday.'
        );
      } else {
        setSubmitError(parseApiError(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelLeave() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await attendanceService.cancelLeave(cancelTarget.id);
      removeLocalLeaveCache(employeeCode, cancelTarget.id);
      notify.success('Pending leave request cancelled.');
      setCancelTarget(null);
      loadData();
    } catch (error) {
      if (error?.response?.status === 404 || error?.response?.status === 405) {
        notify.warning(
          'Cancel leave endpoint is not yet enabled on the backend server.'
        );
      } else {
        notify.error(parseApiError(error));
      }
    } finally {
      setCancelling(false);
    }
  }

  function handleCalendarKeyDown(event, dayNumber) {
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    let nextDay = null;
    if (event.key === 'ArrowRight') nextDay = Math.min(daysInMonth, dayNumber + 1);
    else if (event.key === 'ArrowLeft') nextDay = Math.max(1, dayNumber - 1);
    else if (event.key === 'ArrowDown') nextDay = Math.min(daysInMonth, dayNumber + 7);
    else if (event.key === 'ArrowUp') nextDay = Math.max(1, dayNumber - 7);

    if (nextDay !== null && nextDay !== dayNumber) {
      event.preventDefault();
      const iso = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
      setSelectedDate(iso);
      dayButtonsRef.current[iso]?.focus();
    }
  }

  const attendanceByDate = useMemo(() => {
    const map = new Map();
    for (const rec of attendanceRecords) {
      const d =
        rec?.attendanceDate ||
        (rec?.checkInTime ? toISODate(new Date(rec.checkInTime)) : '');
      if (d) map.set(d, rec);
    }
    return map;
  }, [attendanceRecords]);

  const selectedHolidays = holidays.filter((h) => h.holidayDate === selectedDate);
  const selectedLeaves = leaves.filter(
    (l) => l.startDate <= selectedDate && l.endDate >= selectedDate
  );
  const selectedAttendance = attendanceByDate.get(selectedDate) || null;

  const leaveColumns = [
    {
      key: 'dates',
      label: 'Applied Dates',
      render: (_, row) => {
        const days = inclusiveDayCount(row.startDate, row.endDate);
        return (
          <div>
            <div className="tabular-nums" style={{ fontWeight: 600 }}>
              {formatDate(row.startDate)} - {formatDate(row.endDate)}
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              {days} {days === 1 ? 'day' : 'days'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'leaveType',
      label: 'Type',
      render: (val) => <Badge tone="neutral">{val}</Badge>,
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (val) => val || '-',
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => {
        const st = String(val || 'APPROVED').toUpperCase();
        return <Badge tone={LEAVE_STATUS_TONE[st] || 'neutral'}>{st}</Badge>;
      },
    },
    {
      key: 'reviewNote',
      label: 'HR Decision Notes',
      render: (val, row) => val || row.reviewComment || '-',
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (_, row) => {
        const st = String(row.status || 'APPROVED').toUpperCase();
        if (st !== 'PENDING') return '-';
        return (
          <Button
            variant="coral-outline"
            size="sm"
            onClick={() => setCancelTarget(row)}
          >
            <Trash size={14} aria-hidden="true" />
            Cancel
          </Button>
        );
      },
    },
  ];

  const requestedDays = inclusiveDayCount(leaveForm.startDate, leaveForm.endDate);

  return (
    <div className="leaves-stack">
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-header__title">Leaves &amp; Holidays</h1>
          <p className="page-header__subtitle">
            Submit leave requests, track approval status, and check factory holiday schedules.
          </p>
        </div>
        <div className="page-header__actions">
          <Button onClick={() => { setSubmitError(''); setFormErrors({}); setRequestOpen(true); }}>
            <Plus size={18} aria-hidden="true" />
            Request Leave
          </Button>
        </div>
      </header>

      {accessNotice && <Banner tone="info">{accessNotice}</Banner>}

      {/* ── Status & Type Summaries ─────────────────────────── */}
      <div className="leaves-summary-grid">
        <section className="panel" aria-label="Leave status summary">
          <div className="panel__header">
            <h2 className="panel__title">Request Status</h2>
          </div>
          <div className="leaves-stat-row">
            <div className="leaves-stat-cell">
              <span className="leaves-stat-cell__label">Pending</span>
              <span className="leaves-stat-cell__value tabular-nums">{statusCounts.pending}</span>
            </div>
            <div className="leaves-stat-cell">
              <span className="leaves-stat-cell__label">Approved</span>
              <span className="leaves-stat-cell__value tabular-nums">{statusCounts.approved}</span>
            </div>
            <div className="leaves-stat-cell">
              <span className="leaves-stat-cell__label">Rejected</span>
              <span className="leaves-stat-cell__value tabular-nums">{statusCounts.rejected}</span>
            </div>
          </div>
        </section>

        <section className="panel" aria-label="Leave days by type">
          <div className="panel__header">
            <h2 className="panel__title">Days Taken by Type</h2>
          </div>
          <div className="leaves-stat-row leaves-stat-row--four">
            <div className="leaves-stat-cell">
              <span className="leaves-stat-cell__label">Annual</span>
              <span className="leaves-stat-cell__value tabular-nums">{typeDays.ANNUAL}</span>
            </div>
            <div className="leaves-stat-cell">
              <span className="leaves-stat-cell__label">Casual</span>
              <span className="leaves-stat-cell__value tabular-nums">{typeDays.CASUAL}</span>
            </div>
            <div className="leaves-stat-cell">
              <span className="leaves-stat-cell__label">Sick</span>
              <span className="leaves-stat-cell__value tabular-nums">{typeDays.SICK}</span>
            </div>
            <div className="leaves-stat-cell">
              <span className="leaves-stat-cell__label">Unpaid</span>
              <span className="leaves-stat-cell__value tabular-nums">{typeDays.UNPAID}</span>
            </div>
          </div>
        </section>
      </div>

      {/* ── Interactive Calendar + Day Inspector ────────────── */}
      <div className="calendar-layout">
        <section className="panel calendar-panel" aria-label="Monthly holiday and leave calendar">
          <div className="calendar-toolbar">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous month"
              onClick={() => moveMonth(-1)}
            >
              <CaretLeft size={18} />
            </Button>
            <h2 className="calendar-toolbar__title">{monthLabel}</h2>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next month"
              onClick={() => moveMonth(1)}
            >
              <CaretRight size={18} />
            </Button>
          </div>

          <div className="calendar-weekdays" aria-hidden="true">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="calendar-grid" role="grid" aria-label={`${monthLabel} calendar`}>
            {calendarDays.map((day, idx) => {
              if (!day) {
                return <div key={`blank-${idx}`} className="calendar-blank" aria-hidden="true" />;
              }

              const iso = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayHolidays = holidays.filter((h) => h.holidayDate === iso);
              const nonSundayHoliday = dayHolidays.find((h) => h.type !== 'SUNDAY');
              const isSunday = dayHolidays.some((h) => h.type === 'SUNDAY');
              const dayLeave = leaves.find(
                (l) =>
                  l.startDate <= iso &&
                  l.endDate >= iso &&
                  !['REJECTED', 'CANCELLED'].includes(String(l.status || '').toUpperCase())
              );
              const leaveStatus = String(dayLeave?.status || 'APPROVED').toUpperCase();
              const dayAttendance = attendanceByDate.get(iso);
              const attStatus = String(dayAttendance?.status || '').toUpperCase();
              const isAbsentDay =
                !nonSundayHoliday && !dayLeave && attStatus === 'ABSENT';
              const isPresentDay =
                !nonSundayHoliday &&
                !dayLeave &&
                ['PRESENT', 'HALF_DAY', 'IN_PROGRESS'].includes(attStatus);
              const isSelected = selectedDate === iso;
              const isToday = todayIso === iso;

              const summaryLabel = nonSundayHoliday
                ? nonSundayHoliday.description
                : dayLeave
                  ? `${dayLeave.leaveType} (${leaveStatus})`
                  : isAbsentDay
                    ? 'Absent'
                    : isPresentDay
                      ? ATTENDANCE_STATUS_META[attStatus]?.label || 'Present'
                      : isSunday
                        ? 'Weekly Off'
                        : '';

              return (
                <button
                  key={iso}
                  ref={(el) => { dayButtonsRef.current[iso] = el; }}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  onKeyDown={(e) => handleCalendarKeyDown(e, day)}
                  aria-pressed={isSelected}
                  aria-label={`${formatDate(iso)}${summaryLabel ? `, ${summaryLabel}` : ''}`}
                  className={cn(
                    'calendar-day',
                    isSunday && !nonSundayHoliday && !dayAttendance && 'calendar-day--sunday',
                    nonSundayHoliday && 'calendar-day--holiday',
                    dayLeave && leaveStatus === 'APPROVED' && 'calendar-day--approved',
                    dayLeave && leaveStatus === 'PENDING' && 'calendar-day--pending',
                    isPresentDay && 'calendar-day--present',
                    isAbsentDay && 'calendar-day--absent',
                    isSelected && 'calendar-day--selected'
                  )}
                >
                  <div className="calendar-day__top">
                    <span className="calendar-day__num tabular-nums">{day}</span>
                    {isToday && <span className="calendar-day__today">Today</span>}
                  </div>
                  {summaryLabel && (
                    <span className="calendar-day__label">{summaryLabel}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="calendar-legend">
            <span className="calendar-legend__item">
              <span className="calendar-swatch calendar-swatch--present" aria-hidden="true" />
              Present
            </span>
            <span className="calendar-legend__item">
              <span className="calendar-swatch calendar-swatch--absent" aria-hidden="true" />
              Absent
            </span>
            <span className="calendar-legend__item">
              <span className="calendar-swatch calendar-swatch--sunday" aria-hidden="true" />
              Sunday (Weekly Off)
            </span>
            <span className="calendar-legend__item">
              <span className="calendar-swatch calendar-swatch--holiday" aria-hidden="true" />
              National / Factory Holiday
            </span>
            <span className="calendar-legend__item">
              <span className="calendar-swatch calendar-swatch--approved" aria-hidden="true" />
              Approved Leave
            </span>
            <span className="calendar-legend__item">
              <span className="calendar-swatch calendar-swatch--pending" aria-hidden="true" />
              Pending Leave
            </span>
          </div>
        </section>

        <aside className="panel" aria-label="Selected date details">
          <div className="panel__header">
            <h2 className="panel__title">{formatDate(selectedDate)}</h2>
            <CalendarBlank size={18} color="var(--color-primary)" aria-hidden="true" />
          </div>
          <div className="day-detail-body">
            <div>
              <h3 style={{ fontSize: 'var(--text-sm)', marginBottom: 'var(--space-2)' }}>
                Holidays
              </h3>
              {selectedHolidays.length === 0 ? (
                <p style={{ fontSize: 'var(--text-sm)' }}>No holiday on this date.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  {selectedHolidays.map((h) => (
                    <div key={h.id} className="day-detail-item">
                      <strong>{h.description}</strong>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                        {h.type === 'SUNDAY' ? 'Weekly Off' : h.source}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 style={{ fontSize: 'var(--text-sm)', marginBottom: 'var(--space-2)' }}>
                Attendance
              </h3>
              {!selectedAttendance ? (
                <p style={{ fontSize: 'var(--text-sm)' }}>No attendance record for this date.</p>
              ) : (
                <div className="day-detail-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <strong>{selectedAttendance.shift || 'Assigned Shift'}</strong>
                    <Badge
                      tone={
                        ATTENDANCE_STATUS_META[
                          String(selectedAttendance.status || '').toUpperCase()
                        ]?.tone || 'neutral'
                      }
                    >
                      {ATTENDANCE_STATUS_META[
                        String(selectedAttendance.status || '').toUpperCase()
                      ]?.label || selectedAttendance.status}
                    </Badge>
                  </div>
                  {selectedAttendance.checkInTime && (
                    <span className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                      {formatTime(selectedAttendance.checkInTime)} -{' '}
                      {selectedAttendance.checkOutTime
                        ? formatTime(selectedAttendance.checkOutTime)
                        : 'Active'}{' '}
                      ({formatDuration(selectedAttendance.totalRegularMinutes || 0)})
                    </span>
                  )}
                </div>
              )}
            </div>

            <div>
              <h3 style={{ fontSize: 'var(--text-sm)', marginBottom: 'var(--space-2)' }}>
                Your Leaves
              </h3>
              {selectedLeaves.length === 0 ? (
                <p style={{ fontSize: 'var(--text-sm)' }}>No leave recorded on this date.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  {selectedLeaves.map((l) => (
                    <div key={l.id} className="day-detail-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <strong>{l.leaveType}</strong>
                        <Badge tone={LEAVE_STATUS_TONE[String(l.status || 'APPROVED').toUpperCase()] || 'neutral'}>
                          {l.status || 'APPROVED'}
                        </Badge>
                      </div>
                      {l.reason && (
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                          {l.reason}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* ── My Leave Requests Table ─────────────────────────── */}
      <section aria-label="My leave requests">
        <h2 style={{ marginBottom: 'var(--space-3)' }}>My Leave Requests</h2>
        <DataTable
          columns={leaveColumns}
          data={leaves}
          loading={loading}
          emptyIcon={<CalendarBlank size={22} />}
          emptyTitle="No leave requests submitted"
          emptyDescription="Use Request Leave above to apply for annual, casual, sick, or unpaid leave."
        />
      </section>

      {/* ── Request Leave Modal ─────────────────────────────── */}
      <Modal
        isOpen={requestOpen}
        onClose={() => !submitting && setRequestOpen(false)}
        title="Request Leave"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRequestOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="emp-leave-form" loading={submitting}>
              Submit Leave Request
            </Button>
          </>
        }
      >
        <form
          id="emp-leave-form"
          onSubmit={handleSubmitLeave}
          noValidate
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
        >
          {submitError && <Banner tone="danger">{submitError}</Banner>}

          <Select
            id="leave-type"
            label="Leave Type"
            required
            options={LEAVE_TYPES}
            value={leaveForm.leaveType}
            onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Input
              id="leave-start"
              label="Start Date"
              type="date"
              required
              value={leaveForm.startDate}
              error={formErrors.startDate}
              onChange={(e) => {
                setLeaveForm((p) => ({ ...p, startDate: e.target.value }));
                if (formErrors.startDate) setFormErrors((p) => ({ ...p, startDate: '' }));
              }}
            />
            <Input
              id="leave-end"
              label="End Date"
              type="date"
              min={leaveForm.startDate || undefined}
              required
              value={leaveForm.endDate}
              error={formErrors.endDate}
              onChange={(e) => {
                setLeaveForm((p) => ({ ...p, endDate: e.target.value }));
                if (formErrors.endDate) setFormErrors((p) => ({ ...p, endDate: '' }));
              }}
            />
          </div>

          <div
            style={{
              padding: 'var(--space-3)',
              background: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-sm)',
              color: 'var(--text-primary)',
            }}
          >
            Inclusive duration:{' '}
            <strong className="tabular-nums">
              {requestedDays} {requestedDays === 1 ? 'day' : 'days'}
            </strong>
          </div>

          <Textarea
            id="leave-reason"
            label="Reason"
            placeholder="Briefly describe the reason for leave..."
            required
            value={leaveForm.reason}
            error={formErrors.reason}
            onChange={(e) => {
              setLeaveForm((p) => ({ ...p, reason: e.target.value }));
              if (formErrors.reason) setFormErrors((p) => ({ ...p, reason: '' }));
            }}
          />
        </form>
      </Modal>

      {/* Cancel Confirm */}
      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelLeave}
        title="Cancel pending leave request?"
        message={
          cancelTarget
            ? `Cancel your ${cancelTarget.leaveType} request from ${formatDate(cancelTarget.startDate)} to ${formatDate(cancelTarget.endDate)}?`
            : ''
        }
        confirmLabel="Cancel Request"
        variant="danger"
        loading={cancelling}
      />
    </div>
  );
}
