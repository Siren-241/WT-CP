export const OVERTIME_RATE_MULTIPLIER = 1.5;
export const STANDARD_MONTHLY_WORK_DAYS = 26;

function roundCurrency(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function toDateKey(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  return String(val).slice(0, 10);
}

/**
 * Expand inclusive leave days clipped within [rangeStart, rangeEnd] (YYYY-MM-DD).
 */
function getOverlappingDateKeys(startDate, endDate, rangeStart, rangeEnd) {
  const startKey = toDateKey(startDate);
  const endKey = toDateKey(endDate);
  const effectiveStart = startKey > rangeStart ? startKey : rangeStart;
  const effectiveEnd = endKey < rangeEnd ? endKey : rangeEnd;
  if (!effectiveStart || !effectiveEnd || effectiveEnd < effectiveStart) {
    return [];
  }
  const s = new Date(`${effectiveStart}T00:00:00.000Z`);
  const e = new Date(`${effectiveEnd}T00:00:00.000Z`);
  const keys = [];
  for (let ms = s.getTime(); ms <= e.getTime(); ms += 86400000) {
    keys.push(new Date(ms).toISOString().slice(0, 10));
  }
  return keys;
}

/**
 * Calculate monthly payroll summary for a single employee from attendance and approved leaves.
 * Pure, deterministic utility matching frontend-emp/src/utils/payroll.js.
 */
export function calculateEmployeeMonthlyPayroll({
  employee,
  shift = null,
  records = [],
  leaves = [],
  year,
  month,
  overtimeMultiplier = OVERTIME_RATE_MULTIPLIER,
  standardWorkDays = STANDARD_MONTHLY_WORK_DAYS,
}) {
  const salaryType = String(employee?.salary_type || employee?.salaryType || "MONTHLY").toUpperCase();
  const baseSalary = Math.max(0, Number(employee?.base_salary ?? employee?.baseSalary) || 0);
  const scheduledShiftMinutes = Number(shift?.scheduled_duration_minutes ?? shift?.scheduledDurationMinutes) || 480;
  const scheduledShiftHours = scheduledShiftMinutes / 60;

  const pad = (n) => String(n).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthStart = `${year}-${pad(month)}-01`;
  const monthEnd = `${year}-${pad(month)}-${pad(lastDay)}`;

  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let onLeaveDays = 0;
  let requiresReviewDays = 0;
  let totalRegularMinutes = 0;
  let totalOvertimeMinutes = 0;
  const workedDates = new Set();

  for (const r of records) {
    const status = String(r.status || "").toUpperCase();
    const dateKey = toDateKey(r.attendance_date ?? r.attendanceDate);
    if (status === "PRESENT" || status === "IN_PROGRESS") {
      presentDays += 1;
      if (dateKey) workedDates.add(dateKey);
    } else if (status === "HALF_DAY") {
      halfDays += 1;
      if (dateKey) workedDates.add(dateKey);
    } else if (status === "ABSENT") {
      absentDays += 1;
    } else if (status === "ON_LEAVE") {
      onLeaveDays += 1;
    } else if (status === "REQUIRES_HR_REVIEW") {
      requiresReviewDays += 1;
      if (dateKey) workedDates.add(dateKey);
    }

    totalRegularMinutes += Math.max(0, Number(r.total_regular_minutes ?? r.totalRegularMinutes) || 0);
    totalOvertimeMinutes += Math.max(0, Number(r.total_overtime_minutes ?? r.totalOvertimeMinutes) || 0);
  }

  const paidLeaveDateSet = new Set();
  const unpaidLeaveDateSet = new Set();
  const pendingLeaveDateSet = new Set();

  for (const leave of leaves) {
    const status = String(leave.status || "APPROVED").toUpperCase();
    const start = leave.startDate || leave.start_date;
    const end = leave.endDate || leave.end_date;
    const overlappingKeys = getOverlappingDateKeys(start, end, monthStart, monthEnd);
    if (overlappingKeys.length === 0) continue;

    if (status === "PENDING") {
      overlappingKeys.forEach((k) => pendingLeaveDateSet.add(k));
      continue;
    }
    if (status === "REJECTED") {
      continue;
    }

    const leaveType = String(leave.leaveType || leave.leave_type || "").toUpperCase();
    for (const key of overlappingKeys) {
      if (leaveType === "UNPAID") {
        unpaidLeaveDateSet.add(key);
      } else if (!workedDates.has(key)) {
        // Prevent double-crediting the same day as both worked and paid leave
        paidLeaveDateSet.add(key);
      }
    }
  }

  const paidLeaveDays = paidLeaveDateSet.size;
  const unpaidLeaveDays = unpaidLeaveDateSet.size;
  const pendingLeaveDays = pendingLeaveDateSet.size;

  // Prefer approved paid leave days over attendance session ON_LEAVE duplicates
  const effectivePaidLeaveDays = Math.max(paidLeaveDays, Math.max(0, onLeaveDays - unpaidLeaveDays));

  const regularHours = totalRegularMinutes / 60;
  const overtimeHours = totalOvertimeMinutes / 60;

  let hourlyRate = 0;
  let dailyRate = 0;
  let regularPay = 0;
  let absentDeduction = 0;
  let halfDayDeduction = 0;
  let unpaidLeaveDeduction = 0;
  const payableDays = Math.min(
    standardWorkDays,
    presentDays + halfDays * 0.5 + effectivePaidLeaveDays
  );

  if (salaryType === "HOURLY") {
    hourlyRate = baseSalary;
    dailyRate = hourlyRate * scheduledShiftHours;
    regularPay = roundCurrency(regularHours * hourlyRate);
  } else {
    dailyRate = standardWorkDays > 0 ? baseSalary / standardWorkDays : 0;
    hourlyRate = scheduledShiftHours > 0 ? dailyRate / scheduledShiftHours : 0;

    const totalTrackedDays =
      presentDays + halfDays + absentDays + effectivePaidLeaveDays + unpaidLeaveDays;

    if (totalTrackedDays > 0) {
      // Base entitlement across tracked working/leave days, with explicit deduction rows
      regularPay = roundCurrency(Math.min(baseSalary, totalTrackedDays * dailyRate));
      absentDeduction = roundCurrency(absentDays * dailyRate);
      halfDayDeduction = roundCurrency(halfDays * dailyRate * 0.5);
      unpaidLeaveDeduction = roundCurrency(unpaidLeaveDays * dailyRate);
    }
  }

  const overtimePay = roundCurrency(overtimeHours * hourlyRate * overtimeMultiplier);
  const grossEarnings = roundCurrency(regularPay + overtimePay);
  const totalDeductions = roundCurrency(
    absentDeduction + halfDayDeduction + unpaidLeaveDeduction
  );
  const estimatedNetPay = roundCurrency(Math.max(0, grossEarnings - totalDeductions));

  return {
    employeeCode: employee.employee_code || employee.employeeCode,
    employeeName:
      [employee.first_name || employee.firstName, employee.last_name || employee.lastName]
        .filter(Boolean)
        .join(" ") || (employee.employee_code || employee.employeeCode),
    departmentCode: employee.department_code || employee.departmentCode || null,
    departmentName: employee.department_name || employee.departmentName || null,
    shiftName: shift?.shift_name || employee.shift_name || employee.shiftName || null,
    year,
    month,
    monthStart,
    monthEnd,
    salaryType,
    baseSalary: roundCurrency(baseSalary),
    standardWorkDays,
    scheduledWorkDays: standardWorkDays,
    payableDays: Math.round(payableDays * 100) / 100,
    scheduledShiftHours: roundCurrency(scheduledShiftHours),
    overtimeMultiplier,
    dailyRate: roundCurrency(dailyRate),
    hourlyRate: roundCurrency(hourlyRate),
    presentDays,
    halfDays,
    absentDays,
    onLeaveDays,
    requiresReviewDays,
    paidLeaveDays: effectivePaidLeaveDays,
    unpaidLeaveDays,
    pendingLeaveDays,
    totalRegularMinutes,
    totalOvertimeMinutes,
    regularHours: roundCurrency(regularHours),
    overtimeHours: roundCurrency(overtimeHours),
    regularPay,
    overtimePay,
    absentDeduction,
    halfDayDeduction,
    unpaidLeaveDeduction,
    grossEarnings,
    totalDeductions,
    estimatedNetPay,
  };
}
