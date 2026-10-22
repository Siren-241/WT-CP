import { useState, useMemo } from 'react';
import { useAttendanceSystem } from '@context/AttendanceSystemContext';
import { useNotification } from '@context/NotificationContext';
import { downloadFile } from '@utils/downloadFile';
import Card from '@components/common/Card';
import Badge from '@components/common/Badge';
import Avatar from '@components/common/Avatar';
import TablePagination from '@components/tables/TablePagination';
import {
  Download,
  Search,
  Radio,
  Cpu,
  Smartphone,
} from 'lucide-react';
import './ExportPage.css';

// Synthetic enterprise factory attendance log generator
const GENERATE_LOGS = [
  { id: 'att-1', date: '2026-10-20', employee_code: 'EMP-0101', name: 'Amara Vance', department_code: 'PROD-LINE-A', shift: 'SH-01-MORN', clockIn: '05:52', clockOut: '14:35', regHours: 8.0, otHours: 0.0, source: 'Hardware RFID', status: 'Present', salary_type: 'Hourly', rate: 28.50 },
  { id: 'att-2', date: '2026-10-20', employee_code: 'EMP-0102', name: 'Liam O’Connor', department_code: 'PROD-LINE-B', shift: 'SH-01-MORN', clockIn: '05:58', clockOut: '17:00', regHours: 8.0, otHours: 2.5, source: 'Biometric Scanner', status: 'Overtime', salary_type: 'Hourly', rate: 31.00 },
  { id: 'att-3', date: '2026-10-20', employee_code: 'EMP-0103', name: 'Sarah Miller', department_code: 'HR-ADMIN', shift: 'SH-GEN-DAY', clockIn: '08:45', clockOut: '18:15', regHours: 8.0, otHours: 0.25, source: 'Mobile GPS', status: 'Present', salary_type: 'Monthly', rate: 7500.00 },
  { id: 'att-4', date: '2026-10-20', employee_code: 'EMP-0104', name: 'Alex Johnson', department_code: 'MAINT-ENG', shift: 'SH-GEN-DAY', clockIn: '08:30', clockOut: '18:00', regHours: 8.0, otHours: 0.0, source: 'Hardware RFID', status: 'Present', salary_type: 'Monthly', rate: 8400.00 },
  { id: 'att-5', date: '2026-10-20', employee_code: 'EMP-0105', name: 'Elena Rostova', department_code: 'QA-LAB', shift: 'SH-01-MORN', clockIn: '05:50', clockOut: '14:30', regHours: 8.0, otHours: 0.0, source: 'Biometric Scanner', status: 'Present', salary_type: 'Monthly', rate: 6200.00 },
  { id: 'att-6', date: '2026-10-20', employee_code: 'EMP-0106', name: 'Marcus Brody', department_code: 'PROD-LINE-A', shift: 'SH-01-MORN', clockIn: '06:04', clockOut: '17:34', regHours: 8.0, otHours: 3.0, source: 'Hardware RFID', status: 'Overtime', salary_type: 'Monthly', rate: 6800.00 },
  { id: 'att-7', date: '2026-10-20', employee_code: 'EMP-0107', name: 'Carlos Rivera', department_code: 'LOG-WH', shift: 'SH-02-EVE', clockIn: '13:50', clockOut: '22:30', regHours: 8.0, otHours: 0.0, source: 'Mobile GPS', status: 'Present', salary_type: 'Monthly', rate: 5800.00 },
  { id: 'att-8', date: '2026-10-20', employee_code: 'EMP-0108', name: 'Priya Sharma', department_code: 'QA-LAB', shift: 'SH-02-EVE', clockIn: '13:55', clockOut: '22:45', regHours: 8.0, otHours: 0.25, source: 'Biometric Scanner', status: 'Present', salary_type: 'Hourly', rate: 27.00 },
  { id: 'att-9', date: '2026-10-20', employee_code: 'EMP-0110', name: 'Zara Novak', department_code: 'MAINT-ENG', shift: 'SH-03-NIGHT', clockIn: '21:50', clockOut: '09:00', regHours: 8.0, otHours: 2.5, source: 'Hardware RFID', status: 'Overtime', salary_type: 'Hourly', rate: 34.00 },
  { id: 'att-10', date: '2026-10-20', employee_code: 'EMP-0112', name: 'Chloe Dubois', department_code: 'PROD-LINE-A', shift: 'SH-01-MORN', clockIn: '06:12', clockOut: '14:30', regHours: 7.8, otHours: 0.0, source: 'Hardware RFID', status: 'Late Grace', salary_type: 'Hourly', rate: 25.00 },
];

export default function ExportPage() {
  const { notify } = useNotification();
  const { departments } = useAttendanceSystem();

  // Filters
  const [startDate, setStartDate] = useState('2026-10-01');
  const [endDate, setEndDate] = useState('2026-10-20');
  const [selectedDept, setSelectedDept] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Filter logs
  const filteredLogs = useMemo(() => {
    return GENERATE_LOGS.filter((log) => {
      const q = search.toLowerCase();
      const matchesSearch =
        log.name.toLowerCase().includes(q) ||
        log.employee_code.toLowerCase().includes(q) ||
        log.department_code.toLowerCase().includes(q);

      const matchesDept = selectedDept ? log.department_code === selectedDept : true;
      const matchesStatus = statusFilter ? log.status === statusFilter : true;
      const matchesDate =
        (!startDate || log.date >= startDate) &&
        (!endDate || log.date <= endDate);

      return matchesSearch && matchesDept && matchesStatus && matchesDate;
    });
  }, [search, selectedDept, statusFilter, startDate, endDate]);

  const total = filteredLogs.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (page - 1) * limit;
    return filteredLogs.slice(start, start + limit);
  }, [filteredLogs, page, limit]);

  // Enterprise Payroll CSV Export Trigger
  const handleDownloadExport = () => {
    const headers = [
      'Record ID',
      'Date',
      'Employee Code',
      'Full Name',
      'Department Code',
      'Shift Code',
      'Clock In',
      'Clock Out',
      'Regular Hours',
      'Overtime Hours',
      'Total Hours',
      'Salary Type',
      'Rate ($)',
      'Estimated Gross Pay ($)',
      'Punch Terminal Source',
      'Status',
    ];

    const rows = filteredLogs.map((l) => {
      const totalHours = l.regHours + l.otHours;
      const estPay =
        l.salary_type === 'Hourly'
          ? (l.regHours * l.rate + l.otHours * l.rate * 1.5).toFixed(2)
          : ((l.rate / 160) * l.regHours + l.otHours * (l.rate / 160) * 1.5).toFixed(2);

      return [
        l.id,
        l.date,
        l.employee_code,
        `"${l.name}"`,
        l.department_code,
        l.shift,
        l.clockIn,
        l.clockOut,
        l.regHours,
        l.otHours,
        totalHours,
        l.salary_type,
        l.rate,
        estPay,
        `"${l.source}"`,
        l.status,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const filename = `Factory_Attendance_Payroll_${startDate || 'start'}_to_${endDate || 'end'}_${Date.now()}.csv`;

    downloadFile(csvContent, filename, 'text/csv');
    notify.success(`Enterprise Payroll CSV exported (${filteredLogs.length} records).`);
  };

  return (
    <div className="export-page animate-fade-in">
      <div className="export-page__header">
        <div>
          <h1 className="page-title">Attendance Reporting & Payroll Export</h1>
          <p className="page-subtitle">
            Audited worker punch logs, overtime calculations, and enterprise payroll CSV stream generator
          </p>
        </div>

        <button
          className="btn btn--primary"
          onClick={handleDownloadExport}
          title="Download Payroll Export Stream"
        >
          <Download size={16} /> Download Export (CSV)
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="export-filter-card">
        <div className="export-filters-grid">
          <div>
            <label className="form-label">Search Worker / Code</label>
            <div className="input-with-icon">
              <Search size={14} className="input-icon" />
              <input
                type="text"
                className="form-input has-icon"
                placeholder="EMP-0101, worker name..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div>
            <label className="form-label">Department Code</label>
            <select
              className="form-input form-select"
              value={selectedDept}
              onChange={(e) => {
                setSelectedDept(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.department_code}>
                  {d.department_code} — {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label">Attendance Status</label>
            <select
              className="form-input form-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Present">Present Only</option>
              <option value="Overtime">Active Overtime Only</option>
              <option value="Late Grace">Late Grace Period</option>
            </select>
          </div>

          <div>
            <label className="form-label">From Date</label>
            <input
              type="date"
              className="form-input font-mono"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">To Date</label>
            <input
              type="date"
              className="form-input font-mono"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Attendance Records Data Table */}
      <Card padding="none">
        <div className="table-responsive">
          <table className="dt">
            <thead className="dt__head">
              <tr>
                <th className="dt__th">Date</th>
                <th className="dt__th">Employee Code</th>
                <th className="dt__th">Worker Name</th>
                <th className="dt__th">Department</th>
                <th className="dt__th">Shift</th>
                <th className="dt__th">In / Out</th>
                <th className="dt__th">Reg / OT Hrs</th>
                <th className="dt__th">Punch Source</th>
                <th className="dt__th" style={{ textAlign: 'right' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="dt__empty">
                    No attendance punch records found for the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr key={log.id} className="dt__row">
                    <td className="dt__td font-mono" style={{ fontSize: '12px' }}>
                      {log.date}
                    </td>
                    <td className="dt__td">
                      <code className="emp-code-pill font-mono font-bold text-indigo">
                        {log.employee_code}
                      </code>
                    </td>
                    <td className="dt__td">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar name={log.name} size="sm" />
                        <span style={{ fontWeight: 600 }}>{log.name}</span>
                      </div>
                    </td>
                    <td className="dt__td">
                      <span className="dept-code-tag">{log.department_code}</span>
                    </td>
                    <td className="dt__td font-mono" style={{ fontSize: '12px' }}>
                      {log.shift}
                    </td>
                    <td className="dt__td font-mono" style={{ fontSize: '12px' }}>
                      {log.clockIn} → {log.clockOut}
                    </td>
                    <td className="dt__td font-mono">
                      <span>{log.regHours}h</span>
                      {log.otHours > 0 && (
                        <span className="text-amber" style={{ marginLeft: '6px', fontWeight: 'bold' }}>
                          +{log.otHours}h OT
                        </span>
                      )}
                    </td>
                    <td className="dt__td">
                      <div className="source-pill">
                        {log.source.includes('RFID') ? (
                          <Radio size={14} className="text-emerald" />
                        ) : log.source.includes('Biometric') ? (
                          <Cpu size={14} className="text-indigo" />
                        ) : (
                          <Smartphone size={14} className="text-cyan" />
                        )}
                        <span>{log.source}</span>
                      </div>
                    </td>
                    <td className="dt__td" style={{ textAlign: 'right' }}>
                      <Badge
                        variant={
                          log.status === 'Overtime'
                            ? 'warning'
                            : log.status.includes('Late')
                            ? 'danger'
                            : 'success'
                        }
                      >
                        {log.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={page}
          totalPages={totalPages}
          total={total}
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
