/**
 * Pure payroll calculation utility for Employee Salary Summary.
 *
 * Documented constant: Backend system_settings does not yet include an overtime
 * rate multiplier, so OVERTIME_RATE_MULTIPLIER = 1.5 is applied transparently
 * and surfaced in the salary breakdown formula.
 */
export const OVERTIME_RATE_MULTIPLIER = 1.5;
export const STANDARD_MONTHLY_WORK_DAYS = 26;
export const STANDARD_SHIFT_HOURS = 8;

function toDateKey(val) {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function getOverlappingDateKeys(startDate, endDate, rangeStart, rangeEnd) {
  const startKey = toDateKey(startDate);
  const endKey = toDateKey(endDate);
  const effectiveStart = startKey > rangeStart ? startKey : rangeStart;
  const effectiveEnd = endKey < rangeEnd ? endKey : rangeEnd;
  if (!effectiveStart || !effectiveEnd || effectiveEnd < effectiveStart) {
    return [];
  }
  const s = new Date(`${effectiveStart}T00:00:00Z`);
  const e = new Date(`${effectiveEnd}T00:00:00Z`);
  const keys = [];
  for (let ms = s.getTime(); ms <= e.getTime(); ms += 86400000) {
    keys.push(new Date(ms).toISOString().slice(0, 10));
  }
  return keys;
}

/**
 * Compute estimated pre-tax monthly earnings & deductions from attendance & leaves.
 */
export function calculateSalarySummary({
  employee = {},
  shift = null,
  records = [],
  leaves = [],
  year,
  month,
}) {
  const salaryType = String(employee.salaryType || employee.salary_type || 'MONTHLY').toUpperCase();
  const baseSalary = Number(employee.baseSalary ?? employee.base_salary ?? 0);
  const safeBase = Number.isFinite(baseSalary) && baseSalary > 0 ? baseSalary : 0;

  const scheduledHoursPerDay =
    Number(shift?.scheduledDurationMinutes ?? shift?.scheduled_duration_minutes ?? STANDARD_SHIFT_HOURS * 60) / 60 ||
    STANDARD_SHIFT_HOURS;

  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let requiresReviewDays = 0;
  let paidLeaveDaysFromAttendance = 0;
  let totalRegularMinutes = 0;
  let totalOvertimeMinutes = 0;
  const workedDates = new Set();

  for (const rec of records) {
    const status = String(rec.status || '').toUpperCase();
    const dateKey = toDateKey(rec.attendanceDate ?? rec.attendance_date);
    const regMins = Number(rec.totalRegularMinutes ?? rec.total_regular_minutes ?? 0);
    const otMins = Number(rec.totalOvertimeMinutes ?? rec.total_overtime_minutes ?? 0);

    if (Number.isFinite(regMins) && regMins > 0) totalRegularMinutes += regMins;
    if (Number.isFinite(otMins) && otMins > 0) totalOvertimeMinutes += otMins;

    if (status === 'PRESENT' || status === 'IN_PROGRESS') {
      presentDays += 1;
      if (dateKey) workedDates.add(dateKey);
    } else if (status === 'HALF_DAY') {
      halfDays += 1;
      if (dateKey) workedDates.add(dateKey);
    } else if (status === 'ABSENT') {
      absentDays += 1;
    } else if (status === 'ON_LEAVE') {
      paidLeaveDaysFromAttendance += 1;
    } else if (status === 'REQUIRES_HR_REVIEW') {
      requiresReviewDays += 1;
      if (dateKey) workedDates.add(dateKey);
    }
  }

  // Count unpaid and paid leave days within the selected month without double-crediting worked days
  const pad = (n) => String(n).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthStartStr = `${year}-${pad(month)}-01`;
  const monthEndStr = `${year}-${pad(month)}-${pad(lastDay)}`;
  const unpaidDateSet = new Set();
  const paidDateSet = new Set();

  for (const lv of leaves) {
    const lvStatus = String(lv.status || 'APPROVED').toUpperCase();
    if (lvStatus === 'REJECTED' || lvStatus === 'CANCELLED') continue;
    if (!lv.startDate || !lv.endDate) continue;

    const overlappingKeys = getOverlappingDateKeys(
      lv.startDate,
      lv.endDate,
      monthStartStr,
      monthEndStr
    );
    if (overlappingKeys.length === 0) continue;

    const leaveType = String(lv.leaveType || '').toUpperCase();
    for (const key of overlappingKeys) {
      if (leaveType === 'UNPAID') {
        unpaidDateSet.add(key);
      } else if (lvStatus === 'APPROVED' && !workedDates.has(key)) {
        paidDateSet.add(key);
      }
    }
  }

  const unpaidLeaveDays = unpaidDateSet.size;
  const paidLeaveDays = paidDateSet.size;

  const effectivePaidLeaveDays = Math.max(paidLeaveDays, paidLeaveDaysFromAttendance);
  const regularHours = totalRegularMinutes / 60;
  const overtimeHours = totalOvertimeMinutes / 60;
  const payableDays = presentDays + halfDays * 0.5 + effectivePaidLeaveDays;

  let hourlyRate = 0;
  let dailyRate = 0;
  let regularPay = 0;
  let absentDeduction = 0;
  let halfDayDeduction = 0;
  let unpaidLeaveDeduction = 0;

  if (salaryType === 'HOURLY') {
    hourlyRate = safeBase;
    dailyRate = safeBase * scheduledHoursPerDay;
    regularPay = regularHours * hourlyRate;
    // Hourly workers are paid for actual worked hours, so deductions are informational / 0
  } else {
    dailyRate = safeBase / STANDARD_MONTHLY_WORK_DAYS;
    hourlyRate = dailyRate / scheduledHoursPerDay;
    const totalTrackedDays =
      presentDays + halfDays + absentDays + effectivePaidLeaveDays + unpaidLeaveDays;
    if (totalTrackedDays === 0) {
      regularPay = 0;
    } else {
      // Base entitlement across tracked days, with explicit deduction lines subtracted below
      regularPay = Math.min(safeBase, totalTrackedDays * dailyRate);
      absentDeduction = absentDays * dailyRate;
      halfDayDeduction = halfDays * 0.5 * dailyRate;
      unpaidLeaveDeduction = unpaidLeaveDays * dailyRate;
    }
  }

  const overtimePay = overtimeHours * hourlyRate * OVERTIME_RATE_MULTIPLIER;
  const grossEarnings = Math.max(0, regularPay + overtimePay);
  const totalDeductions = Math.max(0, absentDeduction + halfDayDeduction + unpaidLeaveDeduction);
  const estimatedNetPay = Math.max(0, grossEarnings - totalDeductions);

  return {
    salaryType,
    baseSalary: safeBase,
    hourlyRate,
    dailyRate,
    scheduledHoursPerDay,
    scheduledWorkDays: STANDARD_MONTHLY_WORK_DAYS,
    presentDays,
    halfDays,
    absentDays,
    requiresReviewDays,
    paidLeaveDays: effectivePaidLeaveDays,
    unpaidLeaveDays,
    payableDays,
    totalRegularMinutes,
    totalOvertimeMinutes,
    regularHours,
    overtimeHours,
    overtimeMultiplier: OVERTIME_RATE_MULTIPLIER,
    regularPay,
    overtimePay,
    grossEarnings,
    absentDeduction,
    halfDayDeduction,
    unpaidLeaveDeduction,
    totalDeductions,
    estimatedNetPay,
  };
}
