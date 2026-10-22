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
  Radio,
  FileSpreadsheet,
  Building2,
  SlidersHorizontal,
  ExternalLink,
  Cpu,
  UserPlus,
  CalendarDays,
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import './DashboardPage.css';

const HR_NAV = [
  { label: 'Dashboard',   icon: <LayoutDashboard size={18} />,   to: ROUTES.DASHBOARD },
  { label: 'Employees',   icon: <Users size={18} />,             to: ROUTES.HR.EMPLOYEES },
  { label: 'Departments', icon: <Building2 size={18} />,         to: ROUTES.HR.DEPARTMENTS },
  { label: 'Shifts',      icon: <Clock size={18} />,             to: ROUTES.HR.SHIFTS },
  { label: 'Calendar',    icon: <CalendarDays size={18} />,      to: ROUTES.HR.SHIFT_CALENDAR },
  { label: 'Reports & Export', icon: <FileSpreadsheet size={18} />, to: ROUTES.HR.EXPORT },
  { label: 'System & Killswitch', icon: <SlidersHorizontal size={18} />, to: ROUTES.ADMIN.SYSTEM_SETTINGS, adminOnly: true },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const { notify } = useNotification();
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;
  const filteredNav = HR_NAV.filter((item) => !item.adminOnly || isSuperAdmin);

  const {
    mobileKillswitchActive,
    toggleMobileKillswitch,
    recentCheckins,
    employees,
    departments,
    shifts,
    addEmployee,
  } = useAttendanceSystem();

  // ── Quick Add Employee Modal State ──
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newEmployee, setNewEmployee] = useState({
    name: '',
    employee_code: `EMP-0${100 + employees.length + 1}`,
    department_code: departments[0]?.department_code || 'PROD-LINE-A',
    shift_id: shifts[0]?.shift_code || 'SH-01-MORN',
    role: 'Assembly Technician',
    salary_type: 'Hourly',
    base_salary: '28.50',
    phone: '+1 555-0199',
    status: 'ACTIVE',
  });

  // ── Live Stream Filter States ──
  const [punchSearch, setPunchSearch] = useState('');
  const [punchFilter, setPunchFilter] = useState('ALL'); // ALL | ON_TIME | LATE | OVERTIME

  // ── Metrics Calculations ──
  const totalEmployees = employees.length > 0 ? employees.length : 342;
  const presentCount = 289;
  const lateCount = 14;
  const absentOnly = 39;
  const lateAbsentCount = lateCount + absentOnly; // 53
  const presentRate = ((presentCount / totalEmployees) * 100).toFixed(1);
  const activeShiftsCount = shifts.length || 4;

  // ── Department Breakdown Data ──
  const departmentBreakdown = useMemo(() => {
    const defaultStats = {
      'PROD-LINE-A': { present: 132, total: 142 },
      'PROD-LINE-B': { present: 78,  total: 88 },
      'LOG-WH':      { present: 41,  total: 45 },
      'QA-LAB':      { present: 25,  total: 26 },
      'MAINT-ENG':   { present: 20,  total: 23 },
      'HR-ADMIN':    { present: 17,  total: 18 },
    };

    return departments.map((dept) => {
      const stats = defaultStats[dept.department_code] || {
        present: Math.round(dept.employeeCount * 0.9) || 15,
        total: dept.employeeCount || 18,
      };
      const rate = Math.round((stats.present / stats.total) * 100);
      return {
        ...dept,
        present: stats.present,
        total: stats.total,
        rate,
      };
    });
  }, [departments]);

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
      if (punchFilter === 'ON_TIME') return chk.status === 'ON_TIME' || chk.status === 'Present';
      if (punchFilter === 'LATE') return chk.status === 'LATE' || chk.status.includes('Late');
      if (punchFilter === 'OVERTIME') return chk.isOvertime || chk.status === 'OVERTIME';

      return true;
    });
  }, [recentCheckins, punchSearch, punchFilter]);

  // ── Handle Add Employee Submit ──
  function handleAddEmployeeSubmit(e) {
    e.preventDefault();
    if (!newEmployee.name || !newEmployee.employee_code) {
      notify.error('Please complete employee name and code.');
      return;
    }

    addEmployee({
      ...newEmployee,
      base_salary: parseFloat(newEmployee.base_salary) || 25.0,
      email: `${newEmployee.name.toLowerCase().replace(/\s+/g, '.')}@factory.internal`,
    });

    notify.success(`Employee ${newEmployee.name} (${newEmployee.employee_code}) added successfully!`);
    setIsAddModalOpen(false);
    setNewEmployee({
      name: '',
      employee_code: `EMP-0${100 + employees.length + 2}`,
      department_code: departments[0]?.department_code || 'PROD-LINE-A',
      shift_id: shifts[0]?.shift_code || 'SH-01-MORN',
      role: 'Assembly Technician',
      salary_type: 'Hourly',
      base_salary: '28.50',
      phone: '+1 555-0199',
      status: 'ACTIVE',
    });
  }

  return (
    <AppShell navItems={filteredNav} sidebarTitle="Factory Attendance">
      <div className="dashboard animate-fade-in">
        {/* Emergency Killswitch Notice Banner if active */}
        {mobileKillswitchActive && (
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span className="plant-tag">Factory Sector 4 · Plant Floor</span>
              <span className="live-pill">
                <span className="live-dot" /> LIVE SYNC
              </span>
            </div>
            <h1 className="page-title">Operations Command Center</h1>
            <p className="page-subtitle">
              Real-time workforce monitoring, shift overtime tracking, and hardware sync telemetry
            </p>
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
              <CalendarDays size={16} /> Assign Shift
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
            trend="+8 this month"
            trendUp={true}
            variant="primary"
            badge={<Badge variant="primary">Full Roster</Badge>}
            subtitle="Active plant employees"
            onClick={() => navigate(ROUTES.HR.EMPLOYEES)}
          />

          {/* 2. Present Today (with percentage badge) */}
          <StatCard
            title="Present Today"
            value={presentCount}
            icon={<UserCheck size={22} />}
            trend="+2.4% vs yesterday"
            trendUp={true}
            variant="success"
            badge={<Badge variant="success">{presentRate}% Rate</Badge>}
            subtitle={`${totalEmployees - presentCount} absent / off-duty`}
          />

          {/* 3. Late / Absent Count */}
          <StatCard
            title="Late / Absent Count"
            value={lateAbsentCount}
            icon={<ClockAlert size={22} />}
            trend="-3 vs last shift"
            trendUp={false}
            variant="warning"
            badge={<Badge variant="warning">{lateCount} Late · {absentOnly} Absent</Badge>}
            subtitle="Tolerance buffer: 15m"
          />

          {/* 4. Active Shifts Running */}
          <StatCard
            title="Active Shifts Running"
            value={`${activeShiftsCount} Shifts`}
            icon={<Clock size={22} />}
            trend="3 on-site · 1 standby"
            trendUp={true}
            variant="primary"
            badge={<Badge variant="info">24/7 Operations</Badge>}
            subtitle="Shift Alpha, Beta & Gamma"
            onClick={() => navigate(ROUTES.HR.SHIFTS)}
          />
        </div>

        {/* ── Main Analytics Section ── */}
        <div className="dashboard__middle-grid">
          {/* Department Attendance Summary Container */}
          <Card className="dashboard__shift-card">
            <div className="card-header-clean">
              <div>
                <h3 className="section-title">🏢 Department Attendance Summary</h3>
                <p className="section-desc">
                  Live headcount breakdown and presence rates across plant operational sectors
                </p>
              </div>
              <Link to={ROUTES.HR.DEPARTMENTS} className="link-subtle">
                Manage Departments <ExternalLink size={13} />
              </Link>
            </div>

            <div className="dept-summary-pills">
              <span className="dept-pill">
                <CheckCircle2 size={13} className="text-emerald" /> Average Rate: <strong>91.8%</strong>
              </span>
              <span className="dept-pill">
                <Building2 size={13} className="text-indigo" /> <strong>{departments.length} Sectors</strong> Active
              </span>
              <span className="dept-pill">
                <Smartphone size={13} className="text-cyan" /> <strong>3 Depts</strong> Mobile GPS Enabled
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
                          <span style={{ color: 'var(--color-text-muted)' }}>○ RFID Turnstile Only</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Plant Hardware Status & Shift Telemetry */}
          <Card className="dashboard__telemetry-card">
            <div className="card-header-clean">
              <div>
                <h3 className="section-title">📡 Hardware & Shift Telemetry</h3>
                <p className="section-desc">On-site turnstiles, biometric gates and active rosters</p>
              </div>
              <span className="badge badge--success">All Syncing</span>
            </div>

            {/* Shift Distribution Summary */}
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Shift Floor Occupancy
              </p>
              <div className="shift-bars-list">
                <div className="shift-bar-item">
                  <div className="shift-bar-info">
                    <span className="shift-bar-name">Shift Alpha (Morning 06:00 - 14:30)</span>
                    <span className="shift-bar-metric">142 / 150 (94.6%)</span>
                  </div>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill progress-bar-fill--emerald" style={{ width: '94.6%' }} />
                  </div>
                </div>

                <div className="shift-bar-item">
                  <div className="shift-bar-info">
                    <span className="shift-bar-name">Shift Beta (Evening 14:00 - 22:30)</span>
                    <span className="shift-bar-metric">98 / 110 (89.0%)</span>
                  </div>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill progress-bar-fill--indigo" style={{ width: '89%' }} />
                  </div>
                </div>

                <div className="shift-bar-item">
                  <div className="shift-bar-info">
                    <span className="shift-bar-name">Shift Gamma (Night Graveyard 22:00 - 06:30)</span>
                    <span className="shift-bar-metric">49 / 60 (81.6%)</span>
                  </div>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill progress-bar-fill--amber" style={{ width: '81.6%' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Telemetry Gate Status */}
            <div>
              <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Access Terminal Connectivity
              </p>
              <div className="telemetry-items">
                <div className="telemetry-row">
                  <div className="telemetry-name">
                    <Cpu size={16} className="text-emerald" />
                    <span>Main Gate Turnstiles (4x RFID)</span>
                  </div>
                  <span className="telemetry-val">0ms Latency · Online</span>
                </div>

                <div className="telemetry-row">
                  <div className="telemetry-name">
                    <Radio size={16} className="text-emerald" />
                    <span>Bay A & Bay B Biometrics</span>
                  </div>
                  <span className="telemetry-val">12ms Sync · Online</span>
                </div>

                <div className="telemetry-row">
                  <div className="telemetry-name">
                    <Smartphone size={16} className={mobileKillswitchActive ? 'text-rose' : 'text-indigo'} />
                    <span>GPS Geofence Validator</span>
                  </div>
                  <span className="telemetry-val">
                    {mobileKillswitchActive ? 'Service Blocked' : 'Radius 150m OK'}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* ── Live Plant Floor Punch Stream ── */}
        <Card className="dashboard__feed-card" padding="none">
          <div className="card-header-clean" style={{ padding: 'var(--space-5) var(--space-6)', borderBottom: '1px solid var(--color-border-subtle)' }}>
            <div>
              <h3 className="section-title">⚡ Live Plant Floor Punch Stream</h3>
              <p className="section-desc">
                Recent employee check-ins streaming live across RFID gates, Biometric turnstiles, and Mobile GPS
              </p>
            </div>
            <div className="feed-actions">
              <span className="feed-pulse" />
              <span className="feed-status">Auto-Refreshing Stream</span>
            </div>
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
                </tr>
              </thead>
              <tbody>
                {filteredPunches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="dt__empty">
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
                          <code className="emp-code-pill">{chk.employee_code}</code>
                        </td>

                        {/* 3. Timestamp */}
                        <td className="dt__td" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 500 }}>
                          {chk.time}
                        </td>

                        {/* 4. Shift */}
                        <td className="dt__td" style={{ fontSize: '13px', color: 'var(--color-text-primary)' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Clock size={13} style={{ color: 'var(--color-primary-light)' }} />
                            {chk.shift || 'Shift Alpha (Morning)'}
                          </span>
                        </td>

                        {/* 5. Punch Source */}
                        <td className="dt__td">
                          <div className="source-pill">
                            {chk.source.includes('RFID') ? (
                              <Radio size={14} className="text-emerald" />
                            ) : chk.source.includes('Biometric') ? (
                              <Cpu size={14} className="text-indigo" />
                            ) : (
                              <Smartphone size={14} className="text-cyan" />
                            )}
                            <span>{chk.source}</span>
                          </div>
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
                              Overtime (+2.5h)
                            </Badge>
                          ) : isLate ? (
                            <Badge variant="danger">
                              Late (+18m)
                            </Badge>
                          ) : (
                            <Badge variant="success">
                              <CheckCircle2 size={11} style={{ marginRight: '4px' }} />
                              On Time
                            </Badge>
                          )}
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
          onClose={() => setIsAddModalOpen(false)}
          title="Quick Add Factory Employee"
          size="md"
          footer={
            <>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setIsAddModalOpen(false)}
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
          <form onSubmit={handleAddEmployeeSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <FormInput
                id="modal-emp-name"
                label="Full Worker Name"
                placeholder="e.g. Samuel Green"
                value={newEmployee.name}
                onChange={(e) => setNewEmployee({ ...newEmployee, name: e.target.value })}
                required
              />
              <FormInput
                id="modal-emp-code"
                label="Employee Code"
                placeholder="EMP-XXXX"
                value={newEmployee.employee_code}
                onChange={(e) => setNewEmployee({ ...newEmployee, employee_code: e.target.value })}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <FormSelect
                id="modal-emp-dept"
                label="Department Sector"
                value={newEmployee.department_code}
                onChange={(e) => setNewEmployee({ ...newEmployee, department_code: e.target.value })}
                options={departments.map((d) => ({
                  value: d.department_code,
                  label: `${d.name} (${d.department_code})`,
                }))}
              />
              <FormSelect
                id="modal-emp-shift"
                label="Shift Assignment"
                value={newEmployee.shift_id}
                onChange={(e) => setNewEmployee({ ...newEmployee, shift_id: e.target.value })}
                options={shifts.map((s) => ({
                  value: s.shift_code,
                  label: `${s.name} (${s.startTime} - ${s.endTime})`,
                }))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <FormInput
                id="modal-emp-role"
                label="Plant Role"
                placeholder="e.g. CNC Machinist"
                value={newEmployee.role}
                onChange={(e) => setNewEmployee({ ...newEmployee, role: e.target.value })}
              />
              <FormSelect
                id="modal-emp-salary-type"
                label="Salary Type"
                value={newEmployee.salary_type}
                onChange={(e) => setNewEmployee({ ...newEmployee, salary_type: e.target.value })}
                options={[
                  { value: 'Hourly', label: 'Hourly Wage ($/hr)' },
                  { value: 'Monthly', label: 'Monthly Fixed Salary' },
                ]}
              />
            </div>

            <FormInput
              id="modal-emp-salary"
              label="Base Compensation Rate"
              placeholder="e.g. 28.50"
              type="number"
              step="0.5"
              value={newEmployee.base_salary}
              onChange={(e) => setNewEmployee({ ...newEmployee, base_salary: e.target.value })}
            />
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
