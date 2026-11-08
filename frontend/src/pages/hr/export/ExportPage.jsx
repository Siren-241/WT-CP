import { useMemo, useState } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import { downloadFile } from '@utils/downloadFile';
import { buildMonthlyReport } from '@api/monthlyReportService';
import * as XLSX from 'xlsx';
import Card from '@components/common/Card';
import TablePagination from '@components/tables/TablePagination';
import {
  Download,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Search,
} from 'lucide-react';
import './ExportPage.css';

const REPORT_CATEGORIES = [
  { value: 'attendance', label: 'Attendance Report' },
  { value: 'employee', label: 'Employee Report' },
  { value: 'leave', label: 'Leave Report' },
  { value: 'shift', label: 'Shift Report' },
  { value: 'department', label: 'Department Report' },
  { value: 'payroll', label: 'Payroll Report' },
];

const REPORT_TITLES = Object.fromEntries(REPORT_CATEGORIES.map(({ value, label }) => [value, label]));

function getReportRows(category, report) {
  if (category === 'employee') return report.employeeRows.map((row) => ({
    'Employee Code': row.employeeCode,
    'Employee Name': row.employeeName,
    Department: row.department,
    Designation: row.designation,
    'Employment Status': row.status,
    Shift: row.shift,
  }));
  if (category === 'leave') return report.employeeRows.map((row) => ({
    'Employee Code': row.employeeCode,
    'Employee Name': row.employeeName,
    'Casual Leave Used': row.leaveSummary.CL || 0,
    'Sick Leave Used': row.leaveSummary.SL || 0,
    'Earned Leave Used': row.leaveSummary.EL || 0,
    'Unpaid Leave (LOP)': row.leaveSummary.LWP || 0,
    'Remaining Paid Balance': row.remainingPaidBalance,
    'Pending Requests': row.pendingLeaveRequests,
  }));
  if (category === 'shift') return report.shiftRows.map((row) => ({
    Shift: row.shift,
    'Employee Count': row.employeeCount,
    'Present Days': row.presentDays,
    'Late Arrivals': row.lateArrivals,
    'Missed Punches': row.missedPunches,
    'Working Hours': row.workingHours,
  }));
  if (category === 'department') return report.departmentRows.map((row) => ({
    Department: row.department,
    'Employee Count': row.employeeCount,
    'Attendance %': row.attendancePercentage,
    Absenteeism: row.absenteeism,
    'Leave Utilization': row.leaveUtilization,
    'Working Hours': row.workingHours,
  }));
  if (category === 'payroll') return report.employeeRows.map((row) => ({
    'Employee Code': row.employeeCode,
    'Employee Name': row.employeeName,
    Department: row.department,
    'Working Days': row.workingDays,
    'Working Hours': row.workingHours,
    'Overtime Hours': row.overtimeHours,
    'Leave Days': row.leaveDays,
    'Attendance %': row.workingDays ? Number(((row.presentDays / row.workingDays) * 100).toFixed(1)) : 0,
  }));
  return report.employeeRows.map((row) => ({
    'Employee Code': row.employeeCode,
    'Employee Name': row.employeeName,
    Department: row.department,
    'Working Days': row.workingDays,
    'Present Days': row.presentDays,
    'Absent Days': row.absentDays,
    'Late Arrivals': row.lateArrivals,
    'Early Departures': row.earlyDepartures,
    'Overtime Hours': row.overtimeHours,
    'Half Days': row.halfDays,
  }));
}

export default function ExportPage() {
  const { notify } = useNotification();
  const { departments, employees, shifts, recentCheckins } = useAttendanceSystem();
  const now = new Date();
  const [reportMonth, setReportMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'));
  const [reportYear, setReportYear] = useState(String(now.getFullYear()));
  const [reportDepartment, setReportDepartment] = useState('');
  const [reportEmployee, setReportEmployee] = useState('');
  const [reportShift, setReportShift] = useState('');
  const [reportCategory, setReportCategory] = useState('attendance');
  const [tableSearch, setTableSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const monthlyReport = useMemo(() => buildMonthlyReport({
    year: Number(reportYear),
    month: Number(reportMonth),
    category: reportCategory,
    department: reportDepartment,
    employee: reportEmployee,
    shift: reportShift,
    employees,
    departments,
    shifts,
    checkins: recentCheckins,
  }), [reportYear, reportMonth, reportCategory, reportDepartment, reportEmployee, reportShift, employees, departments, shifts, recentCheckins]);

  const reportRows = useMemo(() => getReportRows(reportCategory, monthlyReport), [monthlyReport, reportCategory]);
  const visibleRows = useMemo(() => {
    const query = tableSearch.trim().toLowerCase();
    if (!query) return reportRows;
    return reportRows.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(query)));
  }, [reportRows, tableSearch]);
  const totalPages = Math.ceil(visibleRows.length / limit) || 1;
  const paginatedRows = visibleRows.slice((page - 1) * limit, page * limit);
  const columns = reportRows.length ? Object.keys(reportRows[0]) : [];

  const resetFilters = () => {
    setReportMonth(String(now.getMonth() + 1).padStart(2, '0'));
    setReportYear(String(now.getFullYear()));
    setReportDepartment('');
    setReportEmployee('');
    setReportShift('');
    setReportCategory('attendance');
    setTableSearch('');
    setPage(1);
  };

  const exportMonthlyReport = (format) => {
    const metadata = [
      ['Report', REPORT_TITLES[reportCategory]],
      ['Period', `${reportYear}-${reportMonth}`],
      ['Department', reportDepartment || 'All Departments'],
      ['Employee', employees.find((item) => item.id === reportEmployee)?.name || 'All Employees'],
      ['Shift', reportShift || 'All Shifts'],
      [],
    ];
    const sheet = XLSX.utils.aoa_to_sheet([
      ...metadata,
      ...(reportRows.length ? [columns, ...reportRows.map((row) => columns.map((column) => row[column]))] : [['No records available']]),
    ]);
    if (format === 'xlsx') {
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Report');
      XLSX.writeFile(workbook, `Attendance_Report_${reportYear}_${reportMonth}.xlsx`);
    } else {
      downloadFile(XLSX.utils.sheet_to_csv(sheet), `Attendance_Report_${reportYear}_${reportMonth}.csv`, 'text/csv');
    }
    notify.success(`${REPORT_TITLES[reportCategory]} exported as ${format.toUpperCase()}.`);
  };

  return (
    <div className="export-page animate-fade-in">
      <header className="export-page__header">
        <h1 className="page-title">Attendance Reports</h1>
        <div className="export-page__actions">
          <button className="btn btn--outline btn--sm" onClick={() => exportMonthlyReport('csv')}><Download size={15} /> Export CSV</button>
          <button className="btn btn--outline btn--sm" onClick={() => exportMonthlyReport('xlsx')}><FileSpreadsheet size={15} /> Export Excel</button>
          <button className="btn btn--primary btn--sm" onClick={() => window.print()}><FileText size={15} /> Export PDF</button>
        </div>
      </header>

      <section className="export-filter-card" aria-labelledby="report-filters-title">
        <div className="section-heading">
          <h2 id="report-filters-title">Report Filters</h2>
        </div>
        <div className="monthly-report-filter-grid">
          <label>Month<select className="form-input" value={reportMonth} onChange={(event) => { setReportMonth(event.target.value); setPage(1); }}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={String(index + 1).padStart(2, '0')}>{new Date(2000, index, 1).toLocaleString('default', { month: 'long' })}</option>)}</select></label>
          <label>Year<input className="form-input" type="number" min="2000" max="2100" value={reportYear} onChange={(event) => { setReportYear(event.target.value); setPage(1); }} /></label>
          <label>Department<select className="form-input" value={reportDepartment} onChange={(event) => { setReportDepartment(event.target.value); setPage(1); }}><option value="">All Departments</option>{departments.map((item) => <option key={item.id} value={item.department_code}>{item.name}</option>)}</select></label>
          <label>Employee<select className="form-input" value={reportEmployee} onChange={(event) => { setReportEmployee(event.target.value); setPage(1); }}><option value="">All Employees</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.employee_code}</option>)}</select></label>
          <label>Shift<select className="form-input" value={reportShift} onChange={(event) => { setReportShift(event.target.value); setPage(1); }}><option value="">All Shifts</option>{shifts.map((item) => <option key={item.id} value={item.shift_code}>{item.name}</option>)}</select></label>
          <label>Report Category<select className="form-input" value={reportCategory} onChange={(event) => { setReportCategory(event.target.value); setPage(1); }}>{REPORT_CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></label>
        </div>
        <div className="filter-actions">
          <button className="btn btn--secondary btn--sm" onClick={resetFilters}><RotateCcw size={14} /> Reset Filters</button>
          <button className="btn btn--primary btn--sm" onClick={() => setPage(1)}><Search size={14} /> Generate Report</button>
        </div>
      </section>

      <section className="monthly-report-section" aria-labelledby="monthly-overview-title">
        <div className="section-heading"><h2 id="monthly-overview-title">Monthly Overview</h2></div>
        <div className="monthly-report-kpis">
          <div><span>Total Employees</span><strong>{monthlyReport.totals.totalEmployees}</strong></div>
          <div><span>Present Days</span><strong>{monthlyReport.totals.totalPresentDays}</strong></div>
          <div><span>Absent Days</span><strong>{monthlyReport.totals.totalAbsentDays}</strong></div>
          <div><span>Leave Days</span><strong>{monthlyReport.totals.totalLeaveDays}</strong></div>
          <div><span>Overtime Hours</span><strong>{monthlyReport.totals.totalOvertimeHours}</strong></div>
          <div><span>Attendance Percentage</span><strong>{monthlyReport.totals.attendancePercentage}%</strong></div>
        </div>
      </section>

      <Card padding="none" className="report-table-card">
        <div className="report-table-header">
          <div className="section-heading"><h2>{REPORT_TITLES[reportCategory]}</h2></div>
          <div className="report-search">
            <Search size={15} />
            <input className="form-input" value={tableSearch} onChange={(event) => { setTableSearch(event.target.value); setPage(1); }} placeholder="Search report" aria-label="Search report" />
          </div>
        </div>
        <div className="monthly-report-table-wrap">
          <table className="monthly-report-table">
            <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
            <tbody>
              {paginatedRows.length ? paginatedRows.map((row, index) => <tr key={`${reportCategory}-${index}`}>{columns.map((column) => <td key={column}>{row[column] ?? '—'}</td>)}</tr>) : <tr><td colSpan={Math.max(columns.length, 1)} className="table-empty">No records found for the selected filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <TablePagination page={page} totalPages={totalPages} total={visibleRows.length} limit={limit} onPageChange={setPage} onLimitChange={(newLimit) => { setLimit(newLimit); setPage(1); }} />
      </Card>
    </div>
  );
}
