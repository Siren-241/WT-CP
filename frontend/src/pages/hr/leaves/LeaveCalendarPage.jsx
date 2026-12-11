import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import attendanceService from '@api/attendanceService';
import calendarService from '@api/calendarService';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import { parseApiError } from '@utils/errorHandler';
import Badge from '@components/common/Badge';
import Card from '@components/common/Card';
import './LeaveCalendarPage.css';

const LEAVE_TYPES = ['ANNUAL', 'CASUAL', 'SICK', 'UNPAID'];
const toDateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function getMonthDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return [
    ...Array(firstDay.getDay()).fill(null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ];
}

async function getMonthLeaves(startDate, endDate) {
  const firstPage = await attendanceService.getLeaves({
    startDate,
    endDate,
    page: 1,
    limit: 100,
  });
  const records = [...firstPage.data];
  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const result = await attendanceService.getLeaves({
      startDate,
      endDate,
      page,
      limit: 100,
    });
    records.push(...result.data);
  }
  return records;
}

export default function LeaveCalendarPage() {
  const { employees } = useAttendanceSystem();
  const { notify } = useNotification();
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => toDateString(new Date()));
  const [holidays, setHolidays] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [allLeaves, setAllLeaves] = useState([]);
  const [reviewFilter, setReviewFilter] = useState('PENDING');
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewingId, setReviewingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calendarError, setCalendarError] = useState('');
  const [leavesError, setLeavesError] = useState('');
  const [activeForm, setActiveForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    holidayDate: toDateString(new Date()),
    description: '',
  });
  const [leaveForm, setLeaveForm] = useState({
    employeeCode: '',
    startDate: toDateString(new Date()),
    endDate: toDateString(new Date()),
    leaveType: 'ANNUAL',
  });

  const loadLeavesAndCalendar = useCallback(() => {
    const year = month.getFullYear();
    const monthNumber = month.getMonth() + 1;
    const startDate = `${year}-${String(monthNumber).padStart(2, '0')}-01`;
    const endDate = toDateString(new Date(year, monthNumber, 0));

    setLoading(true);
    setCalendarError('');
    setLeavesError('');
    return Promise.allSettled([
      calendarService.getHolidays(year, monthNumber),
      getMonthLeaves(startDate, endDate),
      attendanceService.getLeaves({ page: 1, limit: 100 }),
    ]).then(([holidayResult, leaveResult, queueResult]) => {
      if (holidayResult.status === 'fulfilled') {
        setHolidays(holidayResult.value);
      } else {
        setCalendarError(parseApiError(holidayResult.reason));
      }
      if (leaveResult.status === 'fulfilled') {
        setLeaves(leaveResult.value);
      } else {
        setLeavesError(parseApiError(leaveResult.reason));
      }
      if (queueResult.status === 'fulfilled') {
        setAllLeaves(queueResult.value.data || []);
      }
    }).finally(() => {
      setLoading(false);
    });
  }, [month]);

  useEffect(() => {
    loadLeavesAndCalendar();
  }, [loadLeavesAndCalendar]);

  const calendarDays = useMemo(() => getMonthDays(month), [month]);
  const selectedHolidays = holidays.filter((holiday) => holiday.holidayDate === selectedDate);
  const selectedLeaves = leaves.filter(
    (leave) =>
      leave.startDate <= selectedDate &&
      leave.endDate >= selectedDate &&
      String(leave.status || 'APPROVED').toUpperCase() !== 'REJECTED'
  );
  const pendingCount = useMemo(
    () => allLeaves.filter((l) => String(l.status || '').toUpperCase() === 'PENDING').length,
    [allLeaves]
  );
  const filteredQueue = useMemo(() => {
    if (reviewFilter === 'ALL') return allLeaves;
    return allLeaves.filter(
      (l) => String(l.status || 'APPROVED').toUpperCase() === reviewFilter
    );
  }, [allLeaves, reviewFilter]);
  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  function moveMonth(amount) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(nextMonth);
    setSelectedDate(toDateString(nextMonth));
  }

  async function handleAddHoliday(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await calendarService.createHoliday(holidayForm);
      notify.success('Manual holiday added to the factory calendar.');
      setActiveForm(null);
      const targetDate = new Date(`${holidayForm.holidayDate}T00:00:00`);
      setSelectedDate(holidayForm.holidayDate);
      setMonth(new Date(targetDate.getFullYear(), targetDate.getMonth(), 1));
    } catch (error) {
      notify.error(parseApiError(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddLeave(event) {
    event.preventDefault();
    const employeeCode = leaveForm.employeeCode || employees[0]?.employee_code;
    if (!employeeCode) {
      notify.error('No employees are available to assign leave.');
      return;
    }

    setSaving(true);
    try {
      await attendanceService.createLeave({ ...leaveForm, employeeCode });
      notify.success('Leave recorded and linked to attendance.');
      setActiveForm(null);
      const targetDate = new Date(`${leaveForm.startDate}T00:00:00`);
      setSelectedDate(leaveForm.startDate);
      setMonth(new Date(targetDate.getFullYear(), targetDate.getMonth(), 1));
      await loadLeavesAndCalendar();
    } catch (error) {
      notify.error(parseApiError(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewLeave(leave, nextStatus) {
    setReviewingId(leave.id);
    try {
      await attendanceService.reviewLeave(leave.id, {
        status: nextStatus,
        reviewNote: reviewNotes[leave.id] || '',
      });
      notify.success(
        `Leave request ${nextStatus === 'APPROVED' ? 'approved' : 'rejected'} for ${leave.firstName || leave.employeeCode}.`
      );
      setReviewNotes((prev) => {
        const next = { ...prev };
        delete next[leave.id];
        return next;
      });
      await loadLeavesAndCalendar();
    } catch (error) {
      notify.error(parseApiError(error));
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <div className="leave-page animate-fade-in">
      <header className="leave-page__header">
        <div>
          <h1 className="page-title">Leave &amp; Holiday Calendar</h1>
          <p className="page-subtitle">
            Review employee leave by date and manage factory holidays.
          </p>
        </div>
        <div className="leave-page__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setActiveForm(activeForm === 'leave' ? null : 'leave')}
          >
            <Plus size={16} /> Record leave
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setActiveForm(activeForm === 'holiday' ? null : 'holiday')}
          >
            <Plus size={16} /> Add manual holiday
          </button>
        </div>
      </header>

      <div className="leave-page__layout">
        <Card className="leave-calendar">
          <div className="leave-calendar__toolbar">
            <div className="leave-calendar__month-control">
              <button
                type="button"
                className="leave-icon-button"
                aria-label="Previous month"
                onClick={() => moveMonth(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <h2>{monthLabel}</h2>
              <button
                type="button"
                className="leave-icon-button"
                aria-label="Next month"
                onClick={() => moveMonth(1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <span className="leave-calendar__legend">
              <span className="leave-legend-dot leave-legend-dot--national" /> National
              <span className="leave-legend-dot leave-legend-dot--manual" /> Factory
              <span className="leave-legend-dot leave-legend-dot--leave" /> Employee leave
            </span>
          </div>

          {calendarError && <p className="leave-error" role="alert">{calendarError}</p>}
          {leavesError && <p className="leave-error" role="alert">{leavesError}</p>}

          <div className="leave-calendar__grid" aria-label={`${monthLabel} calendar`}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="leave-calendar__weekday">{day}</div>
            ))}
            {calendarDays.map((day, index) => {
              if (!day) {
                return <div key={`blank-${index}`} className="leave-calendar__blank" />;
              }
              const date = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayHolidays = holidays.filter((holiday) => holiday.holidayDate === date);
              const dayLeaves = leaves.filter(
                (leave) =>
                  leave.startDate <= date &&
                  leave.endDate >= date &&
                  String(leave.status || 'APPROVED').toUpperCase() !== 'REJECTED'
              );
              const isSunday = new Date(month.getFullYear(), month.getMonth(), day).getDay() === 0;
              return (
                <button
                  type="button"
                  key={date}
                  className={`leave-calendar__day${selectedDate === date ? ' leave-calendar__day--selected' : ''}${isSunday ? ' leave-calendar__day--sunday' : ''}`}
                  onClick={() => setSelectedDate(date)}
                  aria-pressed={selectedDate === date}
                >
                  <span className="leave-calendar__day-number">{day}</span>
                  <span className="leave-calendar__events">
                    {dayHolidays.slice(0, 2).map((holiday) => (
                      <span
                        key={holiday.id}
                        className={`leave-calendar__event leave-calendar__event--${holiday.type.toLowerCase()}`}
                        title={holiday.description}
                      >
                        {holiday.description}
                      </span>
                    ))}
                    {dayLeaves.slice(0, dayHolidays.length ? 1 : 2).map((leave) => {
                      const isPending = String(leave.status || '').toUpperCase() === 'PENDING';
                      return (
                        <span
                          key={leave.id}
                          className={`leave-calendar__event ${isPending ? 'leave-calendar__event--leave-pending' : 'leave-calendar__event--leave'}`}
                          title={`${leave.firstName} ${leave.lastName} · ${leave.leaveType} (${leave.status || 'APPROVED'})`}
                        >
                          {leave.firstName} {leave.lastName}
                        </span>
                      );
                    })}
                    {dayHolidays.length + dayLeaves.length > 2 && (
                      <span className="leave-calendar__more">
                        +{dayHolidays.length + dayLeaves.length - 2} more
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {loading && <p className="leave-calendar__loading">Loading calendar data…</p>}
        </Card>

        <div className="leave-page__side">
          {activeForm === 'holiday' && (
            <Card className="leave-form-card">
              <div className="leave-card-heading">
                <div>
                  <h2>Add a factory holiday</h2>
                  <p>Manual holidays are saved in the database.</p>
                </div>
                <button className="leave-icon-button" type="button" aria-label="Close form" onClick={() => setActiveForm(null)}>
                  <X size={17} />
                </button>
              </div>
              <form className="leave-form" onSubmit={handleAddHoliday}>
                <label className="form-field">
                  <span className="form-label">Holiday date</span>
                  <input
                    className="form-input"
                    type="date"
                    required
                    value={holidayForm.holidayDate}
                    onChange={(event) => setHolidayForm({ ...holidayForm, holidayDate: event.target.value })}
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">Holiday name</span>
                  <input
                    className="form-input"
                    type="text"
                    maxLength={200}
                    required
                    value={holidayForm.description}
                    onChange={(event) => setHolidayForm({ ...holidayForm, description: event.target.value })}
                    placeholder="e.g. Diwali"
                  />
                </label>
                <button className="btn btn--primary" type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save holiday'}
                </button>
              </form>
            </Card>
          )}

          {activeForm === 'leave' && (
            <Card className="leave-form-card">
              <div className="leave-card-heading">
                <div>
                  <h2>Record employee leave</h2>
                  <p>Leave dates are reflected in attendance records.</p>
                </div>
                <button className="leave-icon-button" type="button" aria-label="Close form" onClick={() => setActiveForm(null)}>
                  <X size={17} />
                </button>
              </div>
              <form className="leave-form" onSubmit={handleAddLeave}>
                <label className="form-field">
                  <span className="form-label">Employee</span>
                  <select
                    className="form-input form-select"
                    required
                    value={leaveForm.employeeCode || employees[0]?.employee_code || ''}
                    onChange={(event) => setLeaveForm({ ...leaveForm, employeeCode: event.target.value })}
                  >
                    <option value="" disabled>Select employee</option>
                    {employees.map((employee) => (
                      <option key={employee.employee_code} value={employee.employee_code}>
                        {employee.name} · {employee.employee_code}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="leave-form__date-row">
                  <label className="form-field">
                    <span className="form-label">From</span>
                    <input
                      className="form-input"
                      type="date"
                      required
                      value={leaveForm.startDate}
                      onChange={(event) => setLeaveForm({ ...leaveForm, startDate: event.target.value })}
                    />
                  </label>
                  <label className="form-field">
                    <span className="form-label">To</span>
                    <input
                      className="form-input"
                      type="date"
                      min={leaveForm.startDate}
                      required
                      value={leaveForm.endDate}
                      onChange={(event) => setLeaveForm({ ...leaveForm, endDate: event.target.value })}
                    />
                  </label>
                </div>
                <label className="form-field">
                  <span className="form-label">Leave type</span>
                  <select
                    className="form-input form-select"
                    value={leaveForm.leaveType}
                    onChange={(event) => setLeaveForm({ ...leaveForm, leaveType: event.target.value })}
                  >
                    {LEAVE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </label>
                <button className="btn btn--primary" type="submit" disabled={saving || employees.length === 0}>
                  {saving ? 'Saving…' : 'Save leave'}
                </button>
              </form>
            </Card>
          )}

          <Card className="leave-day-card">
            <div className="leave-card-heading">
              <div>
                <p className="leave-day-card__eyebrow">Selected date</p>
                <h2>{new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}</h2>
              </div>
              <CalendarDays size={20} aria-hidden="true" />
            </div>

            <div className="leave-day-card__section">
              <h3>Holidays</h3>
              {selectedHolidays.length === 0 ? (
                <p className="leave-empty">No holiday for this date.</p>
              ) : selectedHolidays.map((holiday) => (
                <div className="leave-detail-row" key={holiday.id}>
                  <span className={`leave-detail-dot leave-detail-dot--${holiday.type.toLowerCase()}`} />
                  <div>
                    <strong>{holiday.description}</strong>
                    <span>{holiday.type === 'SUNDAY' ? 'Weekly off' : holiday.source}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="leave-day-card__section">
              <h3>Employees on leave <span>{selectedLeaves.length}</span></h3>
              {selectedLeaves.length === 0 ? (
                <p className="leave-empty">No leave records for this date.</p>
              ) : selectedLeaves.map((leave) => (
                <div className="leave-detail-row" key={leave.id}>
                  <span className="leave-detail-dot leave-detail-dot--leave" />
                  <div>
                    <strong>{leave.firstName} {leave.lastName}</strong>
                    <span>
                      {leave.employeeCode} · {leave.leaveType} · {leave.status || 'APPROVED'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* ── HR Leave Request Review Section ─────────────────── */}
      <Card padding="none" className="leave-review-card">
        <div className="leave-review-header">
          <div>
            <h2>Leave Requests &amp; HR Approval</h2>
            <p>Review incoming employee leave requests and accept or reject with decision notes.</p>
          </div>

          <div className="leave-review-tabs" role="tablist" aria-label="Filter leave requests by status">
            {[
              { id: 'PENDING', label: 'Pending', count: pendingCount },
              { id: 'APPROVED', label: 'Approved' },
              { id: 'REJECTED', label: 'Rejected' },
              { id: 'ALL', label: 'All' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={reviewFilter === tab.id}
                className={`leave-review-tab${reviewFilter === tab.id ? ' leave-review-tab--active' : ''}`}
                onClick={() => setReviewFilter(tab.id)}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && <span className="leave-review-count">{tab.count}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Employee</th>
                <th className="dt__th">Dates</th>
                <th className="dt__th">Type</th>
                <th className="dt__th">Paid Leaves Taken</th>
                <th className="dt__th">Reason</th>
                <th className="dt__th">Status</th>
                <th className="dt__th">HR Note / Decision</th>
                <th className="dt__th" style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredQueue.length === 0 ? (
                <tr>
                  <td colSpan={8} className="dt__empty">
                    No {reviewFilter === 'ALL' ? '' : `${reviewFilter.toLowerCase()} `}leave requests found.
                  </td>
                </tr>
              ) : filteredQueue.map((leave) => {
                const st = String(leave.status || 'APPROVED').toUpperCase();
                const isPending = st === 'PENDING';
                const busy = reviewingId === leave.id;
                const badgeVariant = st === 'APPROVED' ? 'success' : st === 'REJECTED' ? 'danger' : 'warning';
                const paidDaysTaken = Number(leave.paidLeavesTaken ?? 0);
                const days = Math.max(
                  1,
                  Math.floor(
                    (new Date(`${leave.endDate}T00:00:00Z`) - new Date(`${leave.startDate}T00:00:00Z`)) /
                      86400000
                  ) + 1
                );

                return (
                  <tr key={leave.id} className="dt__row">
                    <td className="dt__td">
                      <strong>{[leave.firstName, leave.lastName].filter(Boolean).join(' ') || leave.employeeCode}</strong>
                      <div className="font-mono" style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                        {leave.employeeCode}
                      </div>
                    </td>
                    <td className="dt__td font-mono">
                      <div>{leave.startDate} to {leave.endDate}</div>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                        {days} {days === 1 ? 'day' : 'days'}
                      </div>
                    </td>
                    <td className="dt__td">
                      <Badge variant="default">{leave.leaveType}</Badge>
                    </td>
                    <td className="dt__td font-mono" style={{ whiteSpace: 'nowrap' }}>
                      <Badge variant={paidDaysTaken > 0 ? 'info' : 'default'}>
                        {paidDaysTaken} {paidDaysTaken === 1 ? 'day' : 'days'} YTD
                      </Badge>
                    </td>
                    <td className="dt__td" style={{ maxWidth: '240px' }}>
                      {leave.reason || '—'}
                    </td>
                    <td className="dt__td">
                      <Badge variant={badgeVariant}>{st}</Badge>
                    </td>
                    <td className="dt__td">
                      {isPending ? (
                        <input
                          type="text"
                          className="form-input leave-review-note-input"
                          placeholder="Optional decision note"
                          value={reviewNotes[leave.id] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [leave.id]: e.target.value }))
                          }
                        />
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                          {leave.reviewNote || (leave.reviewedBy ? `Reviewed by ${leave.reviewedBy}` : '—')}
                        </span>
                      )}
                    </td>
                    <td className="dt__td" style={{ textAlign: 'right' }}>
                      {isPending ? (
                        <div className="leave-review-actions">
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            disabled={busy}
                            onClick={() => handleReviewLeave(leave, 'APPROVED')}
                          >
                            <Check size={14} /> Accept
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            disabled={busy}
                            onClick={() => handleReviewLeave(leave, 'REJECTED')}
                          >
                            <X size={14} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Processed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
