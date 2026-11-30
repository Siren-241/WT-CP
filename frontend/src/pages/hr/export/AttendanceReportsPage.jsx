import { useEffect, useMemo, useRef, useState } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import attendanceService from '@api/attendanceService';
import calendarService from '@api/calendarService';
import DataTable from '@components/tables/DataTable';
import TablePagination from '@components/tables/TablePagination';
import { CalendarDays, Download, RefreshCw, Users } from 'lucide-react';
import './AttendanceReportsPage.css';

function getErrorMessage(error) {
  return error.response?.data?.message || error.message || 'The request failed.';
}

function displayDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function displayDate(value) {
  return value ? String(value).slice(0, 10) : '—';
}

export default function AttendanceReportsPage() {
  const { departments, employees } = useAttendanceSystem();
  const { notify } = useNotification();
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({
    totalRecords: 0,
    currentPage: 1,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [recordsRefreshKey, setRecordsRefreshKey] = useState(0);
  const [filterValues, setFilterValues] = useState({
    startDate: '',
    endDate: '',
    departmentCode: '',
    employeeCode: '',
  });
  const [activeFilters, setActiveFilters] = useState({});
  const [liveStatus, setLiveStatus] = useState(null);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [holidays, setHolidays] = useState([]);
  const [holidayForm, setHolidayForm] = useState({ holidayDate: '', description: '' });
  const [leaveForm, setLeaveForm] = useState({
    employeeCode: '',
    startDate: '',
    endDate: '',
    leaveType: 'SICK',
  });
  const [isSavingHoliday, setIsSavingHoliday] = useState(false);
  const [isSavingLeave, setIsSavingLeave] = useState(false);
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);
  const [attendanceForm, setAttendanceForm] = useState(() => {
    const now = new Date();
    const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return {
      employeeCode: '',
      date: localNow.toISOString().slice(0, 10),
      checkInTime: localNow.toISOString().slice(0, 16),
      checkOutTime: '',
      status: 'IN_PROGRESS',
    };
  });

  const columns = useMemo(() => [
    { key: 'attendanceDate', label: 'Date', render: displayDate },
    { key: 'employeeCode', label: 'Employee' },
    {
      key: 'employeeName',
      label: 'Name',
      render: (_value, row) => [row.firstName, row.lastName].filter(Boolean).join(' ') || '—',
    },
    { key: 'departmentCode', label: 'Department' },
    { key: 'checkInTime', label: 'Check-in', render: displayDateTime },
    { key: 'checkOutTime', label: 'Check-out', render: displayDateTime },
    {
      key: 'regularMinutes',
      label: 'Regular (min)',
      render: (_value, row) => row.totalRegularMinutes ?? 0,
    },
    {
      key: 'overtimeMinutes',
      label: 'Overtime (min)',
      render: (_value, row) => row.totalOvertimeMinutes ?? 0,
    },
    { key: 'status', label: 'Status' },
  ], []);

  useEffect(() => {
    let active = true;
    async function loadRecords() {
      setIsLoadingRecords(true);
      try {
        const result = await attendanceService.getRecords({
          ...activeFilters,
          page,
          limit,
        });
        if (active) {
          setRecords(result.data);
          setPagination(result.pagination);
        }
      } catch (error) {
        if (active) {
          const message = getErrorMessage(error);
          setRecords([]);
          setPagination({ totalRecords: 0, currentPage: 1, totalPages: 1 });
          notifyRef.current.error(`Could not load attendance records: ${message}`);
        }
      } finally {
        if (active) setIsLoadingRecords(false);
      }
    }
    loadRecords();
    return () => {
      active = false;
    };
  }, [activeFilters, limit, page, recordsRefreshKey]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([attendanceService.getLiveStatus(), calendarService.getHolidays()])
      .then(([statusResult, holidaysResult]) => {
        if (!active) return;
        if (statusResult.status === 'fulfilled') {
          setLiveStatus(statusResult.value);
        } else {
          notifyRef.current.error(`Could not load live attendance: ${getErrorMessage(statusResult.reason)}`);
        }
        if (holidaysResult.status === 'fulfilled') {
          setHolidays(holidaysResult.value);
        } else {
          notifyRef.current.error(`Could not load holidays: ${getErrorMessage(holidaysResult.reason)}`);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshLiveStatus() {
    setIsRefreshingStatus(true);
    try {
      setLiveStatus(await attendanceService.getLiveStatus());
    } catch (error) {
      notify.error(`Could not refresh attendance status: ${getErrorMessage(error)}`);
    } finally {
      setIsRefreshingStatus(false);
    }
  }

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setActiveFilters(
      Object.fromEntries(
        Object.entries(filterValues).filter(([, value]) => value.trim() !== '')
      )
    );
  }

  async function exportRecords() {
    setIsExporting(true);
    try {
      await attendanceService.exportRecordsCSV(activeFilters);
      notify.success('Attendance CSV downloaded.');
    } catch (error) {
      notify.error(`Could not export attendance records: ${getErrorMessage(error)}`);
    } finally {
      setIsExporting(false);
    }
  }

  async function submitHoliday(event) {
    event.preventDefault();
    setIsSavingHoliday(true);
    try {
      await calendarService.createHoliday(holidayForm);
      setHolidays(await calendarService.getHolidays());
      setHolidayForm({ holidayDate: '', description: '' });
      notify.success('Holiday registered.');
    } catch (error) {
      notify.error(`Could not register holiday: ${getErrorMessage(error)}`);
    } finally {
      setIsSavingHoliday(false);
    }
  }

  async function submitLeave(event) {
    event.preventDefault();
    setIsSavingLeave(true);
    try {
      await attendanceService.createLeave(leaveForm);
      setLeaveForm({
        employeeCode: '',
        startDate: '',
        endDate: '',
        leaveType: 'SICK',
      });
      notify.success('Leave recorded.');
    } catch (error) {
      notify.error(`Could not record leave: ${getErrorMessage(error)}`);
    } finally {
      setIsSavingLeave(false);
    }
  }

  async function submitAttendance(event) {
    event.preventDefault();
    setIsSavingAttendance(true);
    try {
      await attendanceService.recordManual({
        employeeCode: attendanceForm.employeeCode,
        date: attendanceForm.date,
        checkInTime: new Date(attendanceForm.checkInTime).toISOString(),
        checkOutTime: attendanceForm.checkOutTime
          ? new Date(attendanceForm.checkOutTime).toISOString()
          : null,
        status: attendanceForm.status,
      });
      setPage(1);
      setRecordsRefreshKey((key) => key + 1);
      void refreshLiveStatus();
      notify.success('Attendance saved to the database.');
    } catch (error) {
      notify.error(`Could not record attendance: ${getErrorMessage(error)}`);
    } finally {
      setIsSavingAttendance(false);
    }
  }

  return (
    <main className="attendance-reports animate-fade-in">
      <header className="attendance-reports__header">
        <div>
          <h1 className="page-title">Attendance, Leave & Holidays</h1>
          <p className="page-subtitle">
            Live floor status, filtered attendance records, and HR calendar actions.
          </p>
        </div>
        <button
          className="btn btn--primary"
          type="button"
          onClick={exportRecords}
          disabled={isExporting}
        >
          <Download size={16} />
          {isExporting ? 'Preparing CSV…' : 'Export filtered CSV'}
        </button>
      </header>

      <section className="attendance-reports__status" aria-labelledby="live-status-heading">
        <div className="attendance-reports__section-heading">
          <div>
            <h2 id="live-status-heading">Live attendance</h2>
            <p>Employees with an open attendance session by department.</p>
          </div>
          <button
            className="btn btn--secondary"
            type="button"
            onClick={refreshLiveStatus}
            disabled={isRefreshingStatus}
          >
            <RefreshCw size={15} />
            {isRefreshingStatus ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        <div className="attendance-reports__status-grid">
          <article className="attendance-reports__status-card">
            <Users size={20} />
            <span>Currently checked in</span>
            <strong>{liveStatus?.totalActiveEmployees ?? '—'}</strong>
          </article>
          {(liveStatus?.departments || []).map((department) => (
            <article
              className="attendance-reports__status-card"
              key={department.departmentCode}
            >
              <span>{department.departmentCode}</span>
              <strong>{department.activeCount}</strong>
            </article>
          ))}
        </div>
      </section>

      <section className="attendance-reports__panel" aria-labelledby="manual-attendance-heading">
        <div className="attendance-reports__section-heading">
          <div>
            <h2 id="manual-attendance-heading">Mark employee attendance</h2>
            <p>HR/Admin entries are saved in the attendance_sessions database table.</p>
          </div>
        </div>
        <form className="attendance-reports__manual-form" onSubmit={submitAttendance}>
          <label>
            Employee
            <select
              className="form-input form-select"
              required
              value={attendanceForm.employeeCode}
              onChange={(event) => setAttendanceForm((current) => ({
                ...current,
                employeeCode: event.target.value,
              }))}
            >
              <option value="">Select employee</option>
              {employees.map((employee) => (
                <option key={employee.employee_code} value={employee.employee_code}>
                  {employee.name} ({employee.employee_code})
                </option>
              ))}
            </select>
          </label>
          <label>
            Attendance date
            <input
              className="form-input"
              type="date"
              required
              value={attendanceForm.date}
              onChange={(event) => {
                const date = event.target.value;
                setAttendanceForm((current) => ({
                  ...current,
                  date,
                  checkInTime: date ? `${date}${current.checkInTime.slice(10)}` : current.checkInTime,
                  checkOutTime: date && current.checkOutTime
                    ? `${date}${current.checkOutTime.slice(10)}`
                    : current.checkOutTime,
                }));
              }}
            />
          </label>
          <label>
            Check-in
            <input
              className="form-input"
              type="datetime-local"
              required
              value={attendanceForm.checkInTime}
              onChange={(event) => setAttendanceForm((current) => ({
                ...current,
                checkInTime: event.target.value,
              }))}
            />
          </label>
          <label>
            Check-out (optional)
            <input
              className="form-input"
              type="datetime-local"
              value={attendanceForm.checkOutTime}
              onChange={(event) => setAttendanceForm((current) => ({
                ...current,
                checkOutTime: event.target.value,
              }))}
            />
          </label>
          <label>
            Status
            <select
              className="form-input form-select"
              value={attendanceForm.status}
              onChange={(event) => setAttendanceForm((current) => ({
                ...current,
                status: event.target.value,
              }))}
            >
              <option value="IN_PROGRESS">In progress</option>
              <option value="PRESENT">Present</option>
              <option value="HALF_DAY">Half day</option>
              <option value="REQUIRES_HR_REVIEW">Requires HR review</option>
            </select>
          </label>
          <button
            className="btn btn--primary"
            type="submit"
            disabled={isSavingAttendance || employees.length === 0}
          >
            {isSavingAttendance ? 'Saving attendance…' : 'Save attendance'}
          </button>
        </form>
        {employees.length === 0 && <p>No employees are available to mark.</p>}
      </section>

      <section className="attendance-reports__panel" aria-labelledby="records-heading">
        <div className="attendance-reports__section-heading">
          <div>
            <h2 id="records-heading">Attendance records</h2>
            <p>JSON results are paginated; CSV exports all records matching these filters.</p>
          </div>
        </div>
        <form className="attendance-reports__filters" onSubmit={applyFilters}>
          <label>
            Start date
            <input
              className="form-input"
              type="date"
              value={filterValues.startDate}
              onChange={(event) => setFilterValues((current) => ({
                ...current,
                startDate: event.target.value,
              }))}
            />
          </label>
          <label>
            End date
            <input
              className="form-input"
              type="date"
              value={filterValues.endDate}
              onChange={(event) => setFilterValues((current) => ({
                ...current,
                endDate: event.target.value,
              }))}
            />
          </label>
          <label>
            Department
            <select
              className="form-input form-select"
              value={filterValues.departmentCode}
              onChange={(event) => setFilterValues((current) => ({
                ...current,
                departmentCode: event.target.value,
              }))}
            >
              <option value="">All departments</option>
              {departments.map((department) => (
                <option key={department.department_code} value={department.department_code}>
                  {department.department_code}
                </option>
              ))}
            </select>
          </label>
          <label>
            Employee code
            <input
              className="form-input"
              value={filterValues.employeeCode}
              onChange={(event) => setFilterValues((current) => ({
                ...current,
                employeeCode: event.target.value,
              }))}
              placeholder="EMP-0001"
            />
          </label>
          <button className="btn btn--primary" type="submit">Apply filters</button>
        </form>
        <DataTable
          columns={columns}
          data={records}
          rowKey="sessionId"
          isLoading={isLoadingRecords}
          emptyMessage="No attendance records match these filters."
        />
        <TablePagination
          page={pagination.currentPage}
          totalPages={pagination.totalPages}
          total={pagination.totalRecords}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
        />
      </section>

      <section className="attendance-reports__management">
        <article className="attendance-reports__panel">
          <div className="attendance-reports__section-heading">
            <div>
              <h2><CalendarDays size={18} /> Factory holidays</h2>
              <p>Register factory-wide holidays and review the schedule.</p>
            </div>
          </div>
          <form className="attendance-reports__stacked-form" onSubmit={submitHoliday}>
            <label>
              Holiday date
              <input
                className="form-input"
                type="date"
                required
                value={holidayForm.holidayDate}
                onChange={(event) => setHolidayForm((current) => ({
                  ...current,
                  holidayDate: event.target.value,
                }))}
              />
            </label>
            <label>
              Description
              <input
                className="form-input"
                maxLength={200}
                required
                value={holidayForm.description}
                onChange={(event) => setHolidayForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))}
                placeholder="Factory holiday"
              />
            </label>
            <button className="btn btn--primary" type="submit" disabled={isSavingHoliday}>
              {isSavingHoliday ? 'Saving…' : 'Add holiday'}
            </button>
          </form>
          <ul className="attendance-reports__holiday-list">
            {holidays.map((holiday) => (
              <li key={holiday.id}>
                <time dateTime={displayDate(holiday.holidayDate)}>{displayDate(holiday.holidayDate)}</time>
                <span>{holiday.description}</span>
              </li>
            ))}
            {holidays.length === 0 && <li>No holidays have been registered.</li>}
          </ul>
        </article>

        <article className="attendance-reports__panel">
          <div className="attendance-reports__section-heading">
            <div>
              <h2>Record employee leave</h2>
              <p>Approved leave dates are stored against the employee record.</p>
            </div>
          </div>
          <form className="attendance-reports__stacked-form" onSubmit={submitLeave}>
            <label>
              Employee code
              <input
                className="form-input"
                required
                value={leaveForm.employeeCode}
                onChange={(event) => setLeaveForm((current) => ({
                  ...current,
                  employeeCode: event.target.value,
                }))}
                placeholder="EMP-0001"
              />
            </label>
            <div className="attendance-reports__date-pair">
              <label>
                Start date
                <input
                  className="form-input"
                  type="date"
                  required
                  value={leaveForm.startDate}
                  onChange={(event) => setLeaveForm((current) => ({
                    ...current,
                    startDate: event.target.value,
                  }))}
                />
              </label>
              <label>
                End date
                <input
                  className="form-input"
                  type="date"
                  min={leaveForm.startDate || undefined}
                  required
                  value={leaveForm.endDate}
                  onChange={(event) => setLeaveForm((current) => ({
                    ...current,
                    endDate: event.target.value,
                  }))}
                />
              </label>
            </div>
            <label>
              Leave type
              <select
                className="form-input form-select"
                value={leaveForm.leaveType}
                onChange={(event) => setLeaveForm((current) => ({
                  ...current,
                  leaveType: event.target.value,
                }))}
              >
                <option value="SICK">Sick</option>
                <option value="CASUAL">Casual</option>
                <option value="ANNUAL">Annual</option>
                <option value="UNPAID">Unpaid</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <button className="btn btn--primary" type="submit" disabled={isSavingLeave}>
              {isSavingLeave ? 'Saving…' : 'Record leave'}
            </button>
          </form>
        </article>
      </section>
    </main>
  );
}
