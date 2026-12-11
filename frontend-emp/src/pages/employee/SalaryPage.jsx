import { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer } from '@phosphor-icons/react';
import { useAuth } from '@auth/useAuth';
import attendanceService, {
  getLocalLeaveCache,
  getLocalSessionCache,
} from '@api/attendanceService';
import employeeService from '@api/employeeService';
import {
  formatCurrency,
  formatDate,
  formatDuration,
  toISODate,
} from '@utils/formatters';
import { calculateSalarySummary } from '@utils/payroll';
import { parseApiError } from '@utils/errorHandler';
import Button from '@components/Button';
import Badge from '@components/Badge';
import Banner from '@components/Banner';
import { Select } from '@components/FormControls';
import { Skeleton } from '@components/FeedbackPrimitives';
import './SalaryPage.css';

const MONTH_OPTIONS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export default function SalaryPage() {
  const { user } = useAuth();
  const employeeCode = user?.employeeCode || '';
  const now = new Date();

  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1));

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessNotice, setAccessNotice] = useState('');

  const [profile, setProfile] = useState(null);
  const [department, setDepartment] = useState(null);
  const [shift, setShift] = useState(null);
  const [records, setRecords] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [serverSummary, setServerSummary] = useState(null);

  const yearOptions = useMemo(() => {
    const curr = new Date().getFullYear();
    return [curr, curr - 1, curr - 2].map((y) => ({
      value: String(y),
      label: String(y),
    }));
  }, []);

  const loadSalaryInputs = useCallback(async () => {
    if (!employeeCode) return;
    setLoading(true);
    setError('');
    setAccessNotice('');

    const yr = Number(selectedYear);
    const mo = Number(selectedMonth);
    const startDate = `${yr}-${String(mo).padStart(2, '0')}-01`;
    const lastDay = new Date(yr, mo, 0).getDate();
    const endDate = `${yr}-${String(mo).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    try {
      const [payrollRes, empRes, deptsRes, shiftsRes, recRes, leavesRes] = await Promise.allSettled([
        attendanceService.getPayrollSummary({ employeeCode, month: mo, year: yr }),
        employeeService.getEmployee(employeeCode),
        employeeService.getDepartments(),
        employeeService.getShifts(),
        attendanceService.getRecords({
          employeeCode,
          startDate,
          endDate,
          page: 1,
          limit: 100,
        }),
        attendanceService.getLeaves({
          employeeCode,
          startDate,
          endDate,
          page: 1,
          limit: 100,
        }),
      ]);

      const serverData =
        payrollRes.status === 'fulfilled'
          ? payrollRes.value?.summary || payrollRes.value?.summaries?.[0] || null
          : null;
      setServerSummary(serverData);

      const empData = empRes.status === 'fulfilled' ? empRes.value : user;
      setProfile(empData);

      const allDepts = deptsRes.status === 'fulfilled' ? deptsRes.value : [];
      const deptCode = empData?.departmentCode || user?.departmentCode;
      setDepartment(allDepts.find((d) => d.departmentCode === deptCode) || null);

      const allShifts = shiftsRes.status === 'fulfilled' ? shiftsRes.value : [];
      const shiftId = empData?.shiftId || user?.shiftId;
      setShift(
        allShifts.find((s) => s.id === shiftId) ||
          allShifts.find((s) => s.shiftName === user?.shiftName) ||
          null
      );

      const restricted = [];
      let monthRecs = [];
      if (recRes.status === 'fulfilled') {
        if (recRes.value.restricted) {
          restricted.push('attendance records');
          const recent = await attendanceService.getRecentForEmployee(employeeCode).catch(() => []);
          const cached = getLocalSessionCache(employeeCode);
          const byId = new Map();
          [...cached, ...recent].forEach((r) => {
            if (r?.sessionId) byId.set(r.sessionId, r);
          });
          monthRecs = [...byId.values()].filter((r) => {
            const d = r.attendanceDate || toISODate(new Date(r.checkInTime || 0));
            return d >= startDate && d <= endDate;
          });
        } else {
          monthRecs = recRes.value.data;
        }
      }
      setRecords(monthRecs);

      let monthLeaves = [];
      if (leavesRes.status === 'fulfilled') {
        if (leavesRes.value.restricted) {
          restricted.push('leave records');
          monthLeaves = getLocalLeaveCache(employeeCode);
        } else {
          monthLeaves = leavesRes.value.data;
        }
      }
      setLeaves(monthLeaves);

      if (restricted.length > 0) {
        setAccessNotice(
          `Backend permission note: ${restricted.join(' and ')} return 403 for employee tokens on the server; estimate uses cached sessions.`
        );
      }
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }, [employeeCode, selectedYear, selectedMonth, user]);

  useEffect(() => {
    loadSalaryInputs();
  }, [loadSalaryInputs]);

  const clientSummary = useMemo(
    () =>
      calculateSalarySummary({
        employee: profile || user || {},
        shift,
        records,
        leaves,
        year: Number(selectedYear),
        month: Number(selectedMonth),
      }),
    [profile, user, shift, records, leaves, selectedYear, selectedMonth]
  );

  const summary = serverSummary
    ? { ...clientSummary, ...serverSummary }
    : clientSummary;

  const periodLabel = new Date(
    Number(selectedYear),
    Number(selectedMonth) - 1,
    1
  ).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const fullName =
    [profile?.firstName || user?.firstName, profile?.lastName || user?.lastName]
      .filter(Boolean)
      .join(' ') ||
    user?.name ||
    employeeCode;

  return (
    <div className="salary-stack">
      <header className="page-header no-print" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-header__title">Salary Summary</h1>
          <p className="page-header__subtitle">
            Transparent earnings and deductions breakdown derived from your recorded shift attendance.
          </p>
        </div>
        <div className="page-header__actions">
          <Button variant="secondary" onClick={() => window.print()} disabled={loading}>
            <Printer size={18} aria-hidden="true" />
            Print / Save as PDF
          </Button>
        </div>
      </header>

      <div className="panel salary-controls no-print">
        <div className="salary-controls__pickers">
          <Select
            id="salary-month"
            label="Month"
            options={MONTH_OPTIONS}
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            style={{ minWidth: '170px' }}
          />
          <Select
            id="salary-year"
            label="Year"
            options={yearOptions}
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            style={{ minWidth: '120px' }}
          />
        </div>
        <Badge tone="neutral">Period: {periodLabel}</Badge>
      </div>

      {accessNotice && (
        <div className="no-print">
          <Banner tone="info">{accessNotice}</Banner>
        </div>
      )}

      {error && (
        <div className="no-print">
          <Banner
            tone="danger"
            title="Could not load salary summary"
            action={
              <Button variant="secondary" size="sm" onClick={loadSalaryInputs}>
                Retry
              </Button>
            }
          >
            {error}
          </Banner>
        </div>
      )}

      <article id="printable-payslip" className="payslip" aria-label="Monthly salary estimate">
        <div className="payslip__head">
          <div>
            <div className="payslip__org">Factory Smart Attendance - Salary Estimate</div>
            <div className="payslip__period">Pay Period: {periodLabel}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="payslip-kv__label">Generated On</div>
            <div className="payslip-kv__value tabular-nums">{formatDate(new Date())}</div>
          </div>
        </div>

        {loading ? (
          <Skeleton height="240px" />
        ) : (
          <>
            <div className="payslip__meta-grid">
              <div>
                <div className="payslip-kv__label">Employee Name</div>
                <div className="payslip-kv__value">{fullName}</div>
              </div>
              <div>
                <div className="payslip-kv__label">Employee Code</div>
                <div className="payslip-kv__value mono">{employeeCode}</div>
              </div>
              <div>
                <div className="payslip-kv__label">Department</div>
                <div className="payslip-kv__value">
                  {department?.name || user?.departmentName || user?.departmentCode || '-'}
                </div>
              </div>
              <div>
                <div className="payslip-kv__label">Compensation Model</div>
                <div className="payslip-kv__value">
                  {summary.salaryType === 'HOURLY' ? 'Hourly Wage' : 'Monthly Fixed'}
                </div>
              </div>
              <div>
                <div className="payslip-kv__label">Base Rate</div>
                <div className="payslip-kv__value tabular-nums">
                  {formatCurrency(summary.baseSalary)}{' '}
                  {summary.salaryType === 'HOURLY' ? '/ hr' : '/ month'}
                </div>
              </div>
              <div>
                <div className="payslip-kv__label">Worked vs. Scheduled</div>
                <div className="payslip-kv__value tabular-nums">
                  {summary.payableDays} / {summary.scheduledWorkDays} days (
                  {formatDuration(summary.totalRegularMinutes)} reg)
                </div>
              </div>
            </div>

            <div className="payslip__tables">
              <div className="payslip-table-wrap">
                <table className="payslip-table">
                  <thead>
                    <tr>
                      <th>Earnings</th>
                      <th className="payslip-table__num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        Regular Pay
                        <span className="payslip-formula tabular-nums">
                          {summary.salaryType === 'HOURLY'
                            ? `${summary.regularHours.toFixed(2)}h x ${formatCurrency(summary.hourlyRate)}/hr`
                            : `${summary.presentDays} present + ${summary.halfDays} half + ${summary.paidLeaveDays} paid leave (${formatCurrency(summary.dailyRate)}/day)`}
                        </span>
                      </td>
                      <td className="payslip-table__num">{formatCurrency(summary.regularPay)}</td>
                    </tr>
                    <tr>
                      <td>
                        Overtime Pay ({summary.overtimeMultiplier}x)
                        <span className="payslip-formula tabular-nums">
                          {summary.overtimeHours.toFixed(2)}h x {formatCurrency(summary.hourlyRate)} x{' '}
                          {summary.overtimeMultiplier}
                        </span>
                      </td>
                      <td className="payslip-table__num">{formatCurrency(summary.overtimePay)}</td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Gross Earnings</strong>
                      </td>
                      <td className="payslip-table__num">
                        <strong>{formatCurrency(summary.grossEarnings)}</strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="payslip-table-wrap">
                <table className="payslip-table">
                  <thead>
                    <tr>
                      <th>Deductions</th>
                      <th className="payslip-table__num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        Absent Days
                        <span className="payslip-formula tabular-nums">
                          {summary.absentDays} day(s)
                        </span>
                      </td>
                      <td className="payslip-table__num">
                        {formatCurrency(summary.absentDeduction)}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        Half-Day Adjustments
                        <span className="payslip-formula tabular-nums">
                          {summary.halfDays} half-day(s)
                        </span>
                      </td>
                      <td className="payslip-table__num">
                        {formatCurrency(summary.halfDayDeduction)}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        Unpaid Leave
                        <span className="payslip-formula tabular-nums">
                          {summary.unpaidLeaveDays} day(s)
                        </span>
                      </td>
                      <td className="payslip-table__num">
                        {formatCurrency(summary.unpaidLeaveDeduction)}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Total Deductions</strong>
                      </td>
                      <td className="payslip-table__num">
                        <strong>{formatCurrency(summary.totalDeductions)}</strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="net-pay-banner">
              <div>
                <div className="net-pay-banner__label">Estimated Net Pay</div>
                <p className="net-pay-banner__note">
                  Pre-tax, pre-statutory estimate calculated from recorded attendance logs (Gross Earnings minus Total Deductions).
                </p>
              </div>
              <div className="net-pay-banner__amount tabular-nums">
                {formatCurrency(summary.estimatedNetPay)}
              </div>
            </div>
          </>
        )}
      </article>
    </div>
  );
}
