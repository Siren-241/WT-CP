import { getLeavePolicy, getLeaveRequests, getEmployeeLeaveDetails } from './leaveService';
import { normalizeDepartmentCode } from '@config/factoryConfig';

function isoDate(year, month, day = 1) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function clampRange(start, end, monthStart, monthEnd) {
  const from = start > monthStart ? start : monthStart;
  const to = end < monthEnd ? end : monthEnd;
  return from <= to ? [from, to] : null;
}

function workingDays(year, month, weekends, holidays) {
  const total = new Date(year, month, 0).getDate();
  const holidaySet = new Set(holidays);
  let count = 0;
  for (let day = 1; day <= total; day += 1) {
    const date = isoDate(year, month, day);
    const weekday = new Date(`${date}T00:00:00`).getDay();
    if (!weekends.includes(weekday) && !holidaySet.has(date)) count += 1;
  }
  return count;
}

function daysInRange(start, end, weekends, holidays) {
  if (!start || !end || start > end) return 0;
  const holidaySet = new Set(holidays);
  let count = 0;
  for (let cursor = new Date(`${start}T00:00:00`); cursor <= new Date(`${end}T00:00:00`); cursor.setDate(cursor.getDate() + 1)) {
    const date = cursor.toISOString().slice(0, 10);
    if (!weekends.includes(cursor.getDay()) && !holidaySet.has(date)) count += 1;
  }
  return count;
}

function matchesFilters(employee, filters) {
  return (!filters.department || normalizeDepartmentCode(employee.department_code) === normalizeDepartmentCode(filters.department))
    && (!filters.employee || employee.id === filters.employee)
    && (!filters.shift || employee.shift_id === filters.shift);
}

function getAttendanceRows(checkins, employees, filters, monthStart, monthEnd) {
  const employeeIds = new Set(employees.filter((employee) => matchesFilters(employee, filters)).map((employee) => employee.id));
  const employeeCodes = new Set(employees.filter((employee) => matchesFilters(employee, filters)).map((employee) => employee.employee_code));
  return checkins.filter((entry) => entry.date >= monthStart && entry.date <= monthEnd)
    .filter((entry) => employeeIds.has(entry.employeeId) || employeeCodes.has(entry.employee_code))
    .filter((entry, index, rows) => rows.findIndex((candidate) =>
      (candidate.employeeId || candidate.employee_code) === (entry.employeeId || entry.employee_code) && candidate.date === entry.date
    ) === index);
}

function getLeaveDaysForEmployee(employeeId, requests, monthStart, monthEnd, policy) {
  return requests
    .filter((request) => request.employeeId === employeeId && request.status === 'Approved')
    .map((request) => {
      const range = clampRange(request.startDate, request.endDate, monthStart, monthEnd);
      return range ? { ...request, days: daysInRange(range[0], range[1], policy.weekends, policy.holidays || []) * (request.duration === 'half' ? 0.5 : 1) } : null;
    })
    .filter(Boolean);
}

export function buildMonthlyReport({
  year,
  month,
  category = 'attendance',
  department = '',
  employee = '',
  shift = '',
  employees = [],
  departments = [],
  shifts = [],
  checkins = [],
}) {
  const policy = getLeavePolicy();
  const holidays = policy.holidays || [];
  const monthStart = isoDate(year, month);
  const monthEnd = isoDate(year, month, new Date(year, month, 0).getDate());
  const filteredEmployees = employees.filter((item) => matchesFilters(item, { department, employee, shift }));
  const requests = getLeaveRequests();
  const attendance = getAttendanceRows(checkins, employees, { department, employee, shift }, monthStart, monthEnd);
  const baseWorkingDays = workingDays(year, month, policy.weekends, holidays);

  const employeeRows = filteredEmployees.map((item) => {
    const employeeAttendance = attendance.filter((entry) => entry.employeeId === item.id || entry.employee_code === item.employee_code);
    const leaves = getLeaveDaysForEmployee(item.id, requests, monthStart, monthEnd, policy);
    const leaveDays = leaves.reduce((sum, leave) => sum + leave.days, 0);
    const joinDate = item.joinDate || monthStart;
    const effectiveStart = joinDate > monthStart ? joinDate : monthStart;
    const effectiveWorkingDays = daysInRange(effectiveStart, monthEnd, policy.weekends, holidays);
    const presentDays = employeeAttendance.filter((entry) => !['Absent', 'MISSED'].includes(entry.status)).length;
    const absentDays = Math.max(0, effectiveWorkingDays - presentDays - leaveDays);
    const lateArrivals = employeeAttendance.filter((entry) => entry.status === 'Late' || entry.status === 'LATE').length;
    const earlyDepartures = employeeAttendance.filter((entry) => entry.earlyDeparture || entry.status === 'EARLY_DEPARTURE').length;
    const overtimeHours = employeeAttendance.reduce((sum, entry) => sum + Number(entry.otHours || entry.overtimeHours || 0), 0);
    const halfDays = employeeAttendance.filter((entry) => entry.halfDay || entry.status === 'HALF_DAY').length;
    const details = getEmployeeLeaveDetails(item);
    const leaveSummary = details.balances.reduce((result, balance) => {
      result[balance.code] = leaves.filter((leave) => leave.leaveType === balance.code).reduce((sum, leave) => sum + leave.days, 0);
      return result;
    }, {});
    return {
      employeeCode: item.employee_code,
      employeeName: item.name,
      department: item.department || item.department_code,
      designation: item.role || '—',
      status: item.status,
      shift: item.shift_id || '—',
      workingDays: effectiveWorkingDays,
      presentDays,
      absentDays,
      lateArrivals,
      earlyDepartures,
      overtimeHours,
      halfDays,
      leaveDays,
      leaveSummary,
      remainingPaidBalance: details.paidRemaining,
      pendingLeaveRequests: requests.filter((request) => request.employeeId === item.id && request.status === 'Pending' && request.startDate <= monthEnd && request.endDate >= monthStart).length,
      approvedLeaveRequests: requests.filter((request) => request.employeeId === item.id && request.status === 'Approved' && request.startDate <= monthEnd && request.endDate >= monthStart).length,
      rejectedLeaveRequests: requests.filter((request) => request.employeeId === item.id && request.status === 'Rejected' && request.startDate <= monthEnd && request.endDate >= monthStart).length,
      workingHours: employeeAttendance.reduce((sum, entry) => sum + Number(entry.regHours || entry.hours || 0), 0),
    };
  });

  const departmentRows = departments
    .filter((item) => !department || normalizeDepartmentCode(item.department_code) === normalizeDepartmentCode(department))
    .map((item) => {
      const rows = employeeRows.filter((employeeRow) => employeeRow.department === item.department_code || employees.find((employee) => employee.employee_code === employeeRow.employeeCode)?.department_code === item.department_code);
      const working = rows.reduce((sum, row) => sum + row.workingDays, 0);
      const present = rows.reduce((sum, row) => sum + row.presentDays, 0);
      return {
        department: item.name,
        departmentCode: item.department_code,
        employeeCount: rows.length,
        attendancePercentage: working ? Number(((present / working) * 100).toFixed(1)) : 0,
        absenteeism: rows.reduce((sum, row) => sum + row.absentDays, 0),
        leaveUtilization: rows.reduce((sum, row) => sum + row.leaveDays, 0),
        workingHours: Number(rows.reduce((sum, row) => sum + row.workingHours, 0).toFixed(2)),
      };
    });

  const shiftRows = shifts.filter((item) => !shift || item.shift_code === shift).map((item) => {
    const rows = employeeRows.filter((employeeRow) => employeeRow.shift === item.shift_code);
    return {
      shift: item.name,
      shiftCode: item.shift_code,
      employeeCount: rows.length,
      presentDays: rows.reduce((sum, row) => sum + row.presentDays, 0),
      lateArrivals: rows.reduce((sum, row) => sum + row.lateArrivals, 0),
      missedPunches: rows.reduce((sum, row) => sum + row.absentDays, 0),
      workingHours: Number(rows.reduce((sum, row) => sum + row.workingHours, 0).toFixed(2)),
    };
  });

  const totals = {
    totalEmployees: filteredEmployees.length,
    totalPresentDays: employeeRows.reduce((sum, row) => sum + row.presentDays, 0),
    totalAbsentDays: employeeRows.reduce((sum, row) => sum + row.absentDays, 0),
    totalLeaveDays: employeeRows.reduce((sum, row) => sum + row.leaveDays, 0),
    totalOvertimeHours: Number(employeeRows.reduce((sum, row) => sum + row.overtimeHours, 0).toFixed(2)),
    attendancePercentage: employeeRows.reduce((sum, row) => sum + row.workingDays, 0)
      ? Number(((employeeRows.reduce((sum, row) => sum + row.presentDays, 0) / employeeRows.reduce((sum, row) => sum + row.workingDays, 0)) * 100).toFixed(1))
      : 0,
    totalWorkingDays: baseWorkingDays,
  };

  return { year, month, category, monthStart, monthEnd, totals, employeeRows, departmentRows, shiftRows, attendanceRows: attendance };
}
