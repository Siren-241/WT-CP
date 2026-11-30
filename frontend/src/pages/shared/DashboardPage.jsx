import { useState, useMemo } from 'react';
import { ROUTES } from '@router/routes';
import { ROLES } from '@config/roles';
import { useAuth } from '@auth/useAuth';
import { Link, useNavigate } from 'react-router-dom';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import AppShell from '@components/layout/AppShell';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import Avatar from '@components/common/Avatar';
import StatCard from '@components/common/StatCard';
import Modal from '@components/feedback/Modal';
import FormInput from '@components/forms/FormInput';
import FormSelect from '@components/forms/FormSelect';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Clock,
  ClockAlert,
  Smartphone,
  ShieldAlert,
  FileSpreadsheet,
  Building2,
  ExternalLink,
  UserPlus,
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Edit,
} from 'lucide-react';
import './DashboardPage.css';

function getLocalDateTimeValue(value) {
  const now = value ? new Date(value) : new Date();
  if (Number.isNaN(now.getTime())) return getLocalDateTimeValue();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function getLocalDateValue() {
  return getLocalDateTimeValue().slice(0, 10);
}

const PRESENT_ATTENDANCE_STATUSES = new Set([
  'PRESENT',
  'HALF_DAY',
  'IN_PROGRESS',
  'REQUIRES_HR_REVIEW',
]);

const HR_NAV = [
  { label: 'Dashboard',   icon: <LayoutDashboard size={18} />,   to: ROUTES.DASHBOARD },
  { label: 'Employees',   icon: <Users size={18} />,             to: ROUTES.HR.EMPLOYEES },
  { label: 'Departments', icon: <Building2 size={18} />,       to: ROUTES.HR.DEPARTMENTS },
  { label: 'Shifts',      icon: <Clock size={18} />,            to: ROUTES.HR.SHIFTS },
  { label: 'Attendance & Leave', icon: <FileSpreadsheet size={18} />, to: ROUTES.HR.EXPORT },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const { notify } = useNotification();

  const {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    recentCheckins,
    employees,
    departments,
    shifts,
    addEmployee,
    recordManualAttendance,
    updateAttendanceRecord,
  } = useAttendanceSystem();

  // ── Quick Add Employee Modal State ──
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [newEmployee, setNewEmployee] = useState({
    name: '',
    employee_code: `EMP-0${100 + employees.length + 1}`,
    department_code: departments[0]?.department_code || 'FA001',
    shift_id: shifts[0]?.id || shifts[0]?.shift_code || '1b5ed5c4-ed51-4dcf-9107-96ae577c61d3',
    role: 'EMPLOYEE',
    salary_type: 'Hourly',
    base_salary: '',
    phone: '+1 555-0199',
    password: '',
    status: 'ACTIVE',
  });

  // ── Manual Attendance Modal State ──
  const [isAttModalOpen, setIsAttModalOpen] = useState(false);
  const [attModalMode, setAttModalMode] = useState('create'); // 'create' | 'edit'
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [attForm, setAttForm] = useState({
    employee_code: '',
    status: 'IN_PROGRESS',
    check_in_time: getLocalDateTimeValue(),
    date: getLocalDateValue(),
    check_out_time: '',
  });
  const [isSubmittingAtt, setIsSubmittingAtt] = useState(false);

  // ── Live Stream Filter States ──
  const [punchSearch, setPunchSearch] = useState('');
  const [punchFilter, setPunchFilter] = useState('ALL'); // ALL | ON_TIME | LATE | OVERTIME

  // ── Metrics Calculations (Live from Database) ──
  const totalEmployees = employees.length;
  const today = getLocalDateValue();
  const todayCheckins = recentCheckins.filter(
    (checkin) => checkin.checkInTime && getLocalDateValue(checkin.checkInTime) === today
  );
  const presentEmployeeCodes = new Set(
    todayCheckins
      .filter((checkin) => PRESENT_ATTENDANCE_STATUSES.has(checkin.status))
      .map((checkin) => checkin.employee_code || checkin.employeeCode)
      .filter(Boolean)
  );
  const presentCount = Math.min(presentEmployeeCodes.size, totalEmployees);
  const lateCount = todayCheckins.filter(
    (checkin) => checkin.status === 'LATE' || String(checkin.status || '').toLowerCase().includes('late')
  ).length;
  const absentOnly = Math.max(0, totalEmployees - presentCount);
  const lateAbsentCount = lateCount + absentOnly;
  const presentRate = totalEmployees > 0 ? ((presentCount / totalEmployees) * 100).toFixed(1) : '0.0';
  const activeShiftsCount = shifts.length;

  // ── Department Breakdown Data (Live from Database) ──
  const departmentBreakdown = useMemo(() => {
    return departments.map((dept) => {
      const code = dept.department_code || dept.departmentCode;
      const deptEmployees = employees.filter(
        (e) => (e.department_code || e.departmentCode) === code
      );
      const total = deptEmployees.length;

      const present = deptEmployees.filter((e) =>
        presentEmployeeCodes.has(e.employee_code || e.employeeCode || e.id)
      ).length;

      const rate = total > 0 ? Math.round((present / total) * 100) : 0;

      return {
        ...dept,
        present,
        total,
        rate,
      };
    });
  }, [departments, employees, presentEmployeeCodes]);

  // ── Filtered Live Punch Stream ──
  const filteredPunches = useMemo(() => {
    return recentCheckins.filter((chk) => {
      const matchesSearch =
        chk.name.toLowerCase().includes(punchSearch.toLowerCase()) ||
        chk.employee_code.toLowerCase().includes(punchSearch.toLowerCase()) ||
        (chk.shift && chk.shift.toLowerCase().includes(punchSearch.toLowerCase())) ||
        chk.department_code.toLowerCase().includes(punchSearch.toLowerCase());

      if (!matchesSearch) return false;

      if (punchFilter === 'ALL') return true;
      if (punchFilter === 'ON_TIME') return ['PRESENT', 'ON_TIME', 'Present'].includes(chk.status);
      if (punchFilter === 'LATE') return chk.status === 'LATE' || chk.status.includes('Late');
      if (punchFilter === 'OVERTIME') return chk.isOvertime || chk.status === 'OVERTIME';

      return true;
    });
  }, [recentCheckins, punchSearch, punchFilter]);

  // ── Handle Add Employee Submit ──
  async function handleAddEmployeeSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!newEmployee.name.trim()) errs.name = 'Full Worker Name is required';
    if (!newEmployee.employee_code.trim()) errs.employee_code = 'Employee Code is required';
    if (newEmployee.password.length < 12) errs.password = 'Password must be at least 12 characters';
    if (!newEmployee.base_salary || isNaN(Number(newEmployee.base_salary)) || Number(newEmployee.base_salary) <= 0) {
      errs.base_salary = 'Please enter a valid base compensation rate';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      notify.error('Please resolve the highlighted form errors.');
      return;
    }

    setFormErrors({});

    try {
      await addEmployee({
        ...newEmployee,
        base_salary: parseFloat(newEmployee.base_salary),
        email: `${newEmployee.name.toLowerCase().replace(/\s+/g, '.')}@factory.internal`,
      });

      notify.success(`Employee ${newEmployee.name} (${newEmployee.employee_code}) added successfully!`);
      setIsAddModalOpen(false);
      setNewEmployee({
        name: '',
        employee_code: `EMP-0${100 + employees.length + 2}`,
        department_code: departments[0]?.department_code || 'FA001',
        shift_id: shifts[0]?.id || '1b5ed5c4-ed51-4dcf-9107-96ae577c61d3',
        role: 'EMPLOYEE',
        salary_type: 'Hourly',
        base_salary: '',
        phone: '+1 555-0199',
        password: '',
        status: 'ACTIVE',
      });
    } catch (err) {
      notify.error(err.message || 'Failed to save employee to database');
    }
  }

  // ── Handle Manual Attendance Open ──
  const handleOpenCreateAttendance = () => {
    setAttModalMode('create');
    setSelectedSessionId(null);
    setAttForm({
      employee_code: employees[0]?.employee_code || '',
      status: 'IN_PROGRESS',
      check_in_time: getLocalDateTimeValue(),
      date: getLocalDateValue(),
      check_out_time: '',
    });
    setIsAttModalOpen(true);
  };

  const handleOpenEditAttendance = (chk) => {
    setAttModalMode('edit');
    setSelectedSessionId(chk.id);
    setAttForm({
      employee_code: chk.employee_code,
      status: ['PRESENT', 'HALF_DAY', 'ABSENT', 'ON_LEAVE', 'IN_PROGRESS', 'REQUIRES_HR_REVIEW'].includes(chk.status)
        ? chk.status
        : 'PRESENT',
      check_in_time: getLocalDateTimeValue(chk.checkInTime),
      date: getLocalDateValue(),
      check_out_time: chk.checkOutTime ? getLocalDateTimeValue(chk.checkOutTime) : '',
    });
    setIsAttModalOpen(true);
  };

  const handleSaveAttendance = async (e) => {
    e.preventDefault();
    if (!attForm.employee_code) {
      notify.error('Please select an employee.');
      return;
    }
    setIsSubmittingAtt(true);
    try {
      if (attModalMode === 'create') {
        await recordManualAttendance({
          employeeCode: attForm.employee_code,
          date: attForm.date,
          status: attForm.status,
          checkInTime: new Date(attForm.check_in_time).toISOString(),
          checkOutTime: attForm.check_out_time ? new Date(attForm.check_out_time).toISOString() : null,
        });
        notify.success(`Attendance recorded successfully for ${attForm.employee_code}!`);
      } else {
        await updateAttendanceRecord(selectedSessionId, {
          status: attForm.status,
          checkInTime: new Date(attForm.check_in_time).toISOString(),
          checkOutTime: attForm.check_out_time ? new Date(attForm.check_out_time).toISOString() : null,
        });
        notify.success('Attendance session updated successfully!');
      }
      setIsAttModalOpen(false);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to update attendance');
    } finally {
      setIsSubmittingAtt(false);
    }
  };

  return (
    <AppShell navItems={HR_NAV} sidebarTitle="Factory Attendance">
      <div className="dashboard animate-fade-in">
        {/* Emergency Killswitch Notice Banner if active */}
        {role === ROLES.SUPER_ADMIN && mobileKillswitchActive && (
          <div className="emergency-banner animate-fade-in">
            <div className="emergency-banner__content">
              <ShieldAlert className="emergency-banner__icon" size={20} />
              <div>
                <strong>Global Mobile Attendance Killswitch is ACTIVE.</strong>
                <p>
                  All worker mobile GPS punch-ins are currently rejected system-wide. On-site Biometric & Hardware RFID gates must be used.
                </p>
              </div>
            </div>
            <button className="btn btn--danger btn--sm" onClick={toggleMobileKillswitch}>
              Deactivate Killswitch
            </button>
          </div>
        )}

        {/* Dashboard Header */}
        <div className="dashboard__header">
          <div>
            <h1 className="page-title">Operations Command Center</h1>
          </div>

          <div className="dashboard__actions">
            <button
              id="export-report-header-btn"
              className="btn btn--secondary"
              onClick={() => navigate(ROUTES.HR.EXPORT)}
            >
              <FileSpreadsheet size={16} /> Export Logs
            </button>
            <button
              id="manage-workforce-btn"
              className="btn btn--primary"
              onClick={() => navigate(ROUTES.HR.EMPLOYEES)}
            >
              <Users size={16} /> Manage Workforce
            </button>
          </div>
        </div>

        {/* ── Quick Actions Toolbar ── */}
        <div className="dashboard__actions-toolbar">
          <div className="dashboard__toolbar-label">
            <Sparkles size={16} className="text-indigo" />
            <span>Quick Actions:</span>
          </div>
          <div className="dashboard__toolbar-buttons">
            <button
              id="quick-add-employee-btn"
              className="btn btn--primary"
              onClick={() => setIsAddModalOpen(true)}
            >
              <UserPlus size={16} /> Add Employee
            </button>
            <button
              id="quick-assign-shift-btn"
              className="btn btn--secondary"
              onClick={() => navigate(ROUTES.HR.SHIFTS)}
            >
              <Clock size={16} /> Assign Shift
            </button>
            <button
              id="quick-export-report-btn"
              className="btn btn--secondary"
              onClick={() => navigate(ROUTES.HR.EXPORT)}
            >
              <FileSpreadsheet size={16} /> Export Report
            </button>
          </div>
        </div>

        {/* ── Top KPI Metrics Section: 4-Column Responsive Grid ── */}
        <div className="dashboard__kpi-grid">
          {/* 1. Total Workforce Count */}
          <StatCard
            title="Total Workforce Count"
            value={totalEmployees}
            icon={<Users size={22} />}
            trend={`${totalEmployees} registered`}
            trendUp={true}
            variant="primary"
            badge={<Badge variant="primary">Active Registry</Badge>}
            subtitle="Registered plant workers"
            onClick={() => navigate(ROUTES.HR.EMPLOYEES)}
          />

          {/* 2. Present Today (with percentage badge) */}
          <StatCard
            title="Present Today"
            value={presentCount}
            icon={<UserCheck size={22} />}
            trend={`${presentCount} checked in`}
            trendUp={presentCount > 0}
            variant="success"
            badge={<Badge variant={presentCount > 0 ? "success" : "neutral"}>{presentRate}% Rate</Badge>}
            subtitle={`${totalEmployees - presentCount} absent / off-duty`}
          />

          {/* 3. Late / Absent Count */}
          <StatCard
            title="Late / Absent Count"
            value={lateAbsentCount}
            icon={<ClockAlert size={22} />}
            trend={`${lateCount} late records`}
            trendUp={false}
            variant="warning"
            badge={<Badge variant="warning">{lateCount} Late · {absentOnly} Absent</Badge>}
            subtitle="Real-time shift tracking"
          />

          {/* 4. Active Shifts Running */}
          <StatCard
            title="Active Shifts Running"
            value={`${activeShiftsCount} Shifts`}
            icon={<Clock size={22} />}
            trend={`${activeShiftsCount} configured`}
            trendUp={true}
            variant="primary"
            badge={<Badge variant="info">Shifts</Badge>}
            subtitle={shifts.map((s) => s.name || s.title || s.shift_name).join(', ') || 'No active shifts'}
            onClick={() => navigate(ROUTES.HR.SHIFTS)}
          />
        </div>

        {/* ── Main Analytics Section ── */}
        <div className="dashboard__middle-grid">
          {/* Department Attendance Summary Container (Full Width) */}
          <Card className="dashboard__shift-card">
            <div className="card-header-clean">
              <h3 className="section-title">Department Attendance Summary</h3>
              <Link to={ROUTES.HR.DEPARTMENTS} className="link-subtle">
                Manage Departments <ExternalLink size={13} />
              </Link>
            </div>

            <div className="dept-summary-pills">
              <span className="dept-pill">
                <CheckCircle2 size={13} className="text-emerald" /> Attendance Rate: <strong>{presentRate}%</strong>
              </span>
              <span className="dept-pill">
                <Building2 size={13} className="text-indigo" /> <strong>{departments.length} Depts</strong> Active
              </span>
              <span className="dept-pill">
                <Smartphone size={13} className="text-cyan" /> <strong>{departments.filter(d => d.allow_mobile_punch || d.isMobileEnabled).length} Depts</strong> Mobile GPS Enabled
              </span>
            </div>

            <div className="dept-bars-grid" style={{ marginTop: 'var(--space-4)' }}>
              {departmentBreakdown.map((dept) => {
                const isHigh = dept.rate >= 90;
                const isMedium = dept.rate >= 85 && dept.rate < 90;
                const progressFillClass = isHigh
                  ? 'progress-bar-fill--emerald'
                  : isMedium
                  ? 'progress-bar-fill--indigo'
                  : 'progress-bar-fill--amber';

                return (
                  <div key={dept.id} className="dept-bar-card">
                    <div className="dept-bar-meta">
                      <div className="dept-bar-left">
                        <span className="dept-code-tag">{dept.department_code}</span>
                        <span className="dept-bar-name">{dept.name}</span>
                      </div>
                      <div className="dept-bar-right">
                        <span className="dept-bar-headcount">
                          <strong>{dept.present}</strong> / {dept.total} Present
                        </span>
                        <Badge variant={isHigh ? 'success' : isMedium ? 'primary' : 'warning'}>
                          {dept.rate}%
                        </Badge>
                      </div>
                    </div>

                    <div className="progress-bar-bg">
                      <div
                        className={`progress-bar-fill ${progressFillClass}`}
                        style={{ width: `${dept.rate}%` }}
                      />
                    </div>

                    <div className="dept-bar-manager">
                      <span>Manager: <strong>{dept.manager}</strong></span>
                      <span>
                        {dept.allow_mobile_punch ? (
                          <span style={{ color: 'var(--color-emerald)' }}>● Mobile GPS Allowed</span>
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)' }}>○ Punch-In Only</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* ── Live Plant Floor Punch Stream ── */}
        <Card className="dashboard__feed-card" padding="none">
          <div className="card-header-clean" style={{ padding: 'var(--space-4) var(--space-6)', borderBottom: '1px solid var(--color-border-subtle)', marginBottom: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <h3 className="section-title">Live Plant Floor Punch Stream</h3>
            <button
              type="button"
              id="open-mark-attendance-btn"
              className="btn btn--primary btn--sm"
              onClick={handleOpenCreateAttendance}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Clock size={14} /> Update / Mark Attendance
            </button>
          </div>

          {/* Punch Stream Toolbar (Search + Filter Tabs) */}
          <div className="punch-stream-toolbar">
            <div className="punch-search-box">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                className="punch-search-input"
                placeholder="Search by worker name, code, or shift…"
                value={punchSearch}
                onChange={(e) => setPunchSearch(e.target.value)}
              />
            </div>

            <div className="punch-filter-tabs">
              <button
                type="button"
                className={`punch-tab-btn ${punchFilter === 'ALL' ? 'punch-tab-btn--active' : ''}`}
                onClick={() => setPunchFilter('ALL')}
              >
                All Punches ({recentCheckins.length})
              </button>
              <button
                type="button"
                className={`punch-tab-btn ${punchFilter === 'ON_TIME' ? 'punch-tab-btn--active' : ''}`}
                onClick={() => setPunchFilter('ON_TIME')}
              >
                On Time
              </button>
              <button
                type="button"
                className={`punch-tab-btn ${punchFilter === 'LATE' ? 'punch-tab-btn--active' : ''}`}
                onClick={() => setPunchFilter('LATE')}
              >
                Late
              </button>
              <button
                type="button"
                className={`punch-tab-btn ${punchFilter === 'OVERTIME' ? 'punch-tab-btn--active' : ''}`}
                onClick={() => setPunchFilter('OVERTIME')}
              >
                Overtime
              </button>
            </div>
          </div>

          {/* Punch Stream Table */}
          <div className="table-responsive">
            <table className="dt">
              <thead className="dt__head">
                <tr>
                  <th className="dt__th">Worker</th>
                  <th className="dt__th">Employee Code</th>
                  <th className="dt__th">Timestamp</th>
                  <th className="dt__th">Shift</th>
                  <th className="dt__th">Punch Source</th>
                  <th className="dt__th">Terminal / Gate</th>
                  <th className="dt__th">Status Badge</th>
                  <th className="dt__th" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPunches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="dt__empty">
                      No check-ins match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredPunches.map((chk) => {
                    const isLate = chk.status === 'LATE' || chk.status.includes('Late');
                    const isOt = chk.isOvertime || chk.status === 'OVERTIME';

                    return (
                      <tr key={chk.id} className="dt__row">
                        {/* 1. Employee Name */}
                        <td className="dt__td">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <Avatar name={chk.name} size="sm" />
                            <div>
                              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{chk.name}</div>
                              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{chk.department_code}</span>
                            </div>
                          </div>
                        </td>

                        {/* 2. Employee Code */}
                        <td className="dt__td">
                          <span className="emp-code-text">{chk.employee_code}</span>
                        </td>

                        {/* 3. Timestamp */}
                        <td className="dt__td" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 500 }}>
                          {chk.time}
                        </td>

                        {/* 4. Shift */}
                        <td className="dt__td" style={{ fontSize: '13px', color: 'var(--color-text-primary)' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Clock size={13} style={{ color: 'var(--color-primary-light)' }} />
                            {chk.shift || 'Morning Shift'}
                          </span>
                        </td>

                        {/* 5. Punch Source */}
                        <td className="dt__td">
                          <span className="punch-source-text">{chk.source}</span>
                        </td>

                        {/* 6. Terminal / Gate */}
                        <td className="dt__td" style={{ color: 'var(--color-text-secondary)', fontSize: '12px' }}>
                          {chk.terminal}
                        </td>

                        {/* 7. Status Badge */}
                        <td className="dt__td">
                          {isOt ? (
                            <Badge variant="warning">
                              <AlertTriangle size={11} style={{ marginRight: '4px' }} />
                              Overtime
                            </Badge>
                          ) : isLate ? (
                            <Badge variant="danger">
                              Late
                            </Badge>
                          ) : (
                            <Badge variant="success">
                              <CheckCircle2 size={11} style={{ marginRight: '4px' }} />
                              On Time
                            </Badge>
                          )}
                        </td>

                        {/* 8. HR Actions */}
                        <td className="dt__td" style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn--outline btn--sm"
                            onClick={() => handleOpenEditAttendance(chk)}
                            style={{ padding: '4px 8px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            title="Update Attendance Record"
                          >
                            <Edit size={12} /> Update
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* ── Quick Add Employee Modal ── */}
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => {
            setIsAddModalOpen(false);
            setFormErrors({});
          }}
          title="Quick Add Factory Employee"
          size="md"
          footer={
            <>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setFormErrors({});
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                id="modal-submit-employee-btn"
                className="btn btn--primary"
                onClick={handleAddEmployeeSubmit}
              >
                Save & Assign Roster
              </button>
            </>
          }
        >
          <form onSubmit={handleAddEmployeeSubmit} className="quick-add-form" noValidate>
            <div className="quick-add-form__row">
              <FormInput
                id="modal-emp-name"
                label="Full Worker Name"
                placeholder="e.g. Samuel Green"
                value={newEmployee.name}
                error={formErrors.name}
                onChange={(e) => {
                  setNewEmployee({ ...newEmployee, name: e.target.value });
                  if (formErrors.name) setFormErrors((p) => ({ ...p, name: null }));
                }}
                required
              />
              <FormInput
                id="modal-emp-code"
                label="Employee Code"
                placeholder="e.g. EMP-0113"
                value={newEmployee.employee_code}
                error={formErrors.employee_code}
                onChange={(e) => {
                  setNewEmployee({ ...newEmployee, employee_code: e.target.value });
                  if (formErrors.employee_code) setFormErrors((p) => ({ ...p, employee_code: null }));
                }}
                required
              />
            </div>

            <div className="quick-add-form__row">
              <FormSelect
                id="modal-emp-dept"
                label="Department Sector"
                value={newEmployee.department_code}
                onChange={(e) => setNewEmployee({ ...newEmployee, department_code: e.target.value })}
                options={departments.map((d) => ({
                  value: d.department_code,
                  label: `${d.name} (${d.department_code})`,
                }))}
                required
              />
              <FormSelect
                id="modal-emp-shift"
                label="Shift Assignment"
                value={newEmployee.shift_id}
                onChange={(e) => setNewEmployee({ ...newEmployee, shift_id: e.target.value })}
                options={shifts.map((s) => ({
                  value: s.shift_code,
                  label: `${s.name} (${s.startTime} – ${s.endTime})`,
                }))}
                required
              />
            </div>

            <div className="quick-add-form__row">
              <FormSelect
                id="modal-emp-role"
                label="Account Role"
                value={newEmployee.role}
                onChange={(e) => setNewEmployee({ ...newEmployee, role: e.target.value })}
                options={[
                  { value: 'EMPLOYEE', label: 'Employee' },
                  { value: 'SUPERVISOR', label: 'Supervisor' },
                  { value: ROLES.HR_MANAGER, label: 'HR Manager' },
                  ...(role === ROLES.SUPER_ADMIN
                    ? [{ value: ROLES.SUPER_ADMIN, label: 'Super Admin' }]
                    : []),
                ]}
              />
              <FormSelect
                id="modal-emp-salary-type"
                label="Salary Type"
                value={newEmployee.salary_type}
                onChange={(e) => setNewEmployee({ ...newEmployee, salary_type: e.target.value })}
                options={[
                  { value: 'Hourly', label: 'Hourly Wage (₹/hr)' },
                  { value: 'Monthly', label: 'Monthly Fixed Salary' },
                ]}
              />
            </div>

            <div className="quick-add-form__row">
              <FormInput
                id="modal-emp-salary"
                label={`Base Salary (₹/${newEmployee.salary_type === 'Hourly' ? 'hour' : 'month'})`}
                placeholder="Enter amount in rupees"
                type="number"
                step="0.5"
                value={newEmployee.base_salary}
                error={formErrors.base_salary}
                onChange={(e) => {
                  setNewEmployee({ ...newEmployee, base_salary: e.target.value });
                  if (formErrors.base_salary) setFormErrors((p) => ({ ...p, base_salary: null }));
                }}
                required
              />
              <FormInput
                id="modal-emp-phone"
                label="Contact Phone"
                placeholder="e.g. +1 555-0199"
                type="tel"
                value={newEmployee.phone}
                onChange={(e) => setNewEmployee({ ...newEmployee, phone: e.target.value })}
              />
            </div>
            <FormInput
              id="modal-emp-password"
              label="Initial Password"
              type="password"
              autoComplete="new-password"
              value={newEmployee.password}
              error={formErrors.password}
              onChange={(e) => {
                setNewEmployee({ ...newEmployee, password: e.target.value });
                if (formErrors.password) setFormErrors((p) => ({ ...p, password: null }));
              }}
              helper="Use at least 12 characters."
              required
            />
          </form>
        </Modal>

        {/* ── HR Manual Attendance Update Modal ── */}
        <Modal
          isOpen={isAttModalOpen}
          onClose={() => setIsAttModalOpen(false)}
          title={attModalMode === 'create' ? 'Record Attendance' : 'Update Attendance Status'}
          size="md"
          footer={
            <>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setIsAttModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="manual-attendance-form"
                className="btn btn--primary"
                disabled={isSubmittingAtt}
              >
                {isSubmittingAtt ? 'Saving to Database...' : attModalMode === 'create' ? 'Save Attendance' : 'Update Record'}
              </button>
            </>
          }
        >
          <form id="manual-attendance-form" onSubmit={handleSaveAttendance} className="quick-add-form">
            <div className="quick-add-form__row">
              <div style={{ flex: 1 }}>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 600 }}>
                  Employee Worker <span className="text-rose">*</span>
                </label>
                <select
                  className="form-input form-select"
                  value={attForm.employee_code}
                  onChange={(e) => setAttForm({ ...attForm, employee_code: e.target.value })}
                  disabled={attModalMode === 'edit'}
                  required
                >
                  {employees.map((emp) => (
                    <option key={emp.employee_code || emp.id} value={emp.employee_code}>
                      {emp.name || emp.employee_code} ({emp.employee_code}) — {emp.department_code || emp.department}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="quick-add-form__row">
              <div style={{ flex: 1 }}>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 600 }}>
                  Attendance Status <span className="text-rose">*</span>
                </label>
                <select
                  className="form-input form-select"
                  value={attForm.status}
                  onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                  required
                >
                  <option value="PRESENT">Present</option>
                  <option value="HALF_DAY">Half Day</option>
                  <option value="ABSENT">Absent</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="REQUIRES_HR_REVIEW">Requires HR Review</option>
                </select>
              </div>
            </div>

            <div className="quick-add-form__row">
              {attModalMode === 'create' && (
                <div style={{ flex: 1 }}>
                  <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 600 }}>
                    Attendance Date <span className="text-rose">*</span>
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={attForm.date}
                    onChange={(e) => setAttForm((current) => ({
                      ...current,
                      date: e.target.value,
                      check_in_time: e.target.value
                        ? `${e.target.value}${current.check_in_time.slice(10)}`
                        : current.check_in_time,
                      check_out_time: e.target.value && current.check_out_time
                        ? `${e.target.value}${current.check_out_time.slice(10)}`
                        : current.check_out_time,
                    }))}
                    required
                  />
                </div>
              )}
            </div>
            <div className="quick-add-form__row">
              <div style={{ flex: 1 }}>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 600 }}>
                  Check-In Timestamp <span className="text-rose">*</span>
                </label>
                <input
                  type="datetime-local"
                  className="form-input font-mono"
                  value={attForm.check_in_time}
                  onChange={(e) => setAttForm({ ...attForm, check_in_time: e.target.value })}
                  required
                />
              </div>
              <div style={{ flex: 1 }}>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 600 }}>
                  Check-Out Timestamp (Optional)
                </label>
                <input
                  type="datetime-local"
                  className="form-input font-mono"
                  value={attForm.check_out_time}
                  onChange={(e) => setAttForm({ ...attForm, check_out_time: e.target.value })}
                />
              </div>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
