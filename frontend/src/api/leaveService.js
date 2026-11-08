const POLICY_KEY = 'hr_leave_policy';
const REQUESTS_KEY = 'hr_leave_requests';
const HOLIDAYS_KEY = 'hr_leave_holidays';

export const DEFAULT_LEAVE_POLICY = {
  leaveYearStart: '01-01',
  leaveYearEnd: '12-31',
  reservationPolicy: 'approval',
  probationMonths: 3,
  weekends: [0, 6],
  types: [
    { code: 'CL', name: 'Casual Leave', allowance: 7, paid: true, accrual: 'annual', carryForward: 0, maxConsecutive: 3, probationEligible: false },
    { code: 'SL', name: 'Sick Leave', allowance: 7, paid: true, accrual: 'annual', carryForward: 0, maxConsecutive: 30, probationEligible: true },
    { code: 'EL', name: 'Earned Leave', allowance: 15, paid: true, accrual: 'annual', carryForward: 5, maxConsecutive: 15, probationEligible: false },
    { code: 'ML', name: 'Maternity Leave', allowance: 0, allowanceLabel: 'As per applicable law', paid: true, accrual: 'annual', carryForward: 0, maxConsecutive: 180, probationEligible: false },
    { code: 'PL', name: 'Paternity Leave', allowance: 5, paid: true, accrual: 'annual', carryForward: 0, maxConsecutive: 5, probationEligible: false },
    { code: 'BL', name: 'Bereavement Leave', allowance: 3, paid: true, accrual: 'annual', carryForward: 0, maxConsecutive: 3, probationEligible: true },
    { code: 'LWP', name: 'Leave Without Pay', allowance: 0, paid: false, accrual: 'annual', carryForward: 0, maxConsecutive: 365, probationEligible: true },
  ],
  overrides: [],
};

function read(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getLeavePolicy() {
  const saved = read(POLICY_KEY, null);
  if (!saved) {
    write(POLICY_KEY, DEFAULT_LEAVE_POLICY);
    return DEFAULT_LEAVE_POLICY;
  }
  return {
    ...DEFAULT_LEAVE_POLICY,
    ...saved,
    types: saved.types || DEFAULT_LEAVE_POLICY.types,
    overrides: saved.overrides || [],
  };
}

export function saveLeavePolicy(policy) {
  const next = { ...getLeavePolicy(), ...policy };
  write(POLICY_KEY, next);
  return next;
}

export function getHolidays() {
  return read(HOLIDAYS_KEY, []);
}

function dateOnly(value) {
  const date = new Date(`${value}T00:00:00`);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function workingDaysBetween(start, end, policy = getLeavePolicy(), holidays = getHolidays()) {
  if (!start || !end || dateOnly(start) > dateOnly(end)) return 0;
  const holidaySet = new Set(holidays);
  let total = 0;
  for (let cursor = dateOnly(start); cursor <= dateOnly(end); cursor.setDate(cursor.getDate() + 1)) {
    const iso = cursor.toISOString().slice(0, 10);
    if (!policy.weekends.includes(cursor.getDay()) && !holidaySet.has(iso)) total += 1;
  }
  return total;
}

export function getLeaveYear(date = new Date(), policy = getLeavePolicy()) {
  const year = date.getFullYear();
  const [startMonth, startDay] = policy.leaveYearStart.split('-').map(Number);
  const start = new Date(year, startMonth - 1, startDay);
  return date < start ? year - 1 : year;
}

function getApplicableType(employee, type, policy) {
  const override = policy.overrides.find((item) =>
    (!item.department || item.department === employee?.department_code) &&
    (!item.employeeCategory || item.employeeCategory === employee?.employee_category) &&
    (!item.employmentType || item.employmentType === employee?.employment_type) &&
    item.code === type.code
  );
  return override ? { ...type, ...override } : type;
}

export function getLeaveRequests() {
  return read(REQUESTS_KEY, []);
}

export function getEmployeeLeaveDetails(employee, year = getLeaveYear()) {
  const policy = getLeavePolicy();
  const requests = getLeaveRequests().filter((request) => request.employeeId === employee.id && request.leaveYear === year);
  const balances = policy.types.map((baseType) => {
    const type = getApplicableType(employee, baseType, policy);
    const approved = requests.filter((request) => request.leaveType === type.code && request.status === 'Approved');
    const pending = requests.filter((request) => request.leaveType === type.code && request.status === 'Pending');
    const used = approved.reduce((sum, request) => sum + request.days, 0);
    const pendingDays = pending.reduce((sum, request) => sum + request.days, 0);
    const allocation = type.accrual === 'monthly'
      ? Math.min(type.allowance, type.allowance * (new Date().getMonth() + 1) / 12)
      : type.allowance;
    return {
      ...type,
      allocated: Number(allocation.toFixed(2)),
      used: Number(used.toFixed(2)),
      pending: Number(pendingDays.toFixed(2)),
      remaining: type.paid ? Number(Math.max(0, allocation - used).toFixed(2)) : null,
    };
  });
  const paid = balances.filter((item) => item.paid);
  return {
    year,
    balances,
    totalAllocated: paid.reduce((sum, item) => sum + item.allocated, 0),
    paidUsed: paid.reduce((sum, item) => sum + item.used, 0),
    paidRemaining: paid.reduce((sum, item) => sum + item.remaining, 0),
    unpaidTaken: balances.filter((item) => !item.paid).reduce((sum, item) => sum + item.used, 0),
    pendingRequests: requests.filter((request) => request.status === 'Pending').length,
    approvedRequests: requests.filter((request) => request.status === 'Approved').length,
    requests,
  };
}

export function createLeaveRequest(payload, employee) {
  const policy = getLeavePolicy();
  const requests = getLeaveRequests();
  const baseType = policy.types.find((item) => item.code === payload.leaveType);
  const type = baseType && getApplicableType(employee, baseType, policy);
  if (!type) throw new Error('Select a valid leave type.');
  const days = workingDaysBetween(payload.startDate, payload.endDate, policy, getHolidays()) * (payload.duration === 'half' ? 0.5 : 1);
  if (!days) throw new Error('The selected dates contain no working days.');
  if (days > type.maxConsecutive) throw new Error(`${type.name} allows a maximum of ${type.maxConsecutive} consecutive day(s).`);
  if (employee?.joinDate && !type.probationEligible) {
    const probationEnd = dateOnly(employee.joinDate);
    probationEnd.setMonth(probationEnd.getMonth() + policy.probationMonths);
    if (dateOnly(payload.startDate) < probationEnd) throw new Error(`${type.name} is not available during the probation period.`);
  }
  const duplicate = requests.some((request) =>
    request.employeeId === employee.id &&
    ['Pending', 'Approved'].includes(request.status) &&
    request.startDate <= payload.endDate &&
    request.endDate >= payload.startDate
  );
  if (duplicate) throw new Error('An active leave request already covers part of these dates.');
  const details = getEmployeeLeaveDetails(employee);
  const balance = details.balances.find((item) => item.code === type.code);
  if (type.paid && !balance?.remaining && !payload.hrAuthorized) {
    throw new Error(`${type.name} has no remaining balance.`);
  }
  if (type.paid && balance.remaining < days && !payload.hrAuthorized) {
    throw new Error(`Only ${balance.remaining} ${type.name} day(s) remain.`);
  }
  const request = {
    id: `leave-${Date.now()}`,
    employeeId: employee.id,
    employeeName: employee.name,
    department: employee.department_code,
    leaveType: type.code,
    leaveTypeName: type.name,
    startDate: payload.startDate,
    endDate: payload.endDate,
    duration: payload.duration,
    days,
    reason: payload.reason.trim(),
    status: 'Pending',
    approvalRemarks: '',
    leaveYear: getLeaveYear(dateOnly(payload.startDate), policy),
    createdAt: new Date().toISOString(),
  };
  write(REQUESTS_KEY, [request, ...requests]);
  return request;
}

export function updateLeaveRequest(id, status, approvalRemarks = '') {
  const requests = getLeaveRequests();
  const index = requests.findIndex((request) => request.id === id);
  if (index < 0) throw new Error('Leave request not found.');
  requests[index] = { ...requests[index], status, approvalRemarks, updatedAt: new Date().toISOString() };
  write(REQUESTS_KEY, requests);
  return requests[index];
}

export function getMonthlyLopReport(year = getLeaveYear()) {
  return getLeaveRequests()
    .filter((request) => request.leaveYear === year && request.status === 'Approved' && request.leaveType === 'LWP')
    .reduce((report, request) => {
      const month = request.startDate.slice(0, 7);
      report[month] = (report[month] || 0) + request.days;
      return report;
    }, {});
}
