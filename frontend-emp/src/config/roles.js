export const ROLES = Object.freeze({
  EMPLOYEE: 'EMPLOYEE',
  SUPERVISOR: 'SUPERVISOR',
  HR_MANAGER: 'HR_MANAGER',
  SUPER_ADMIN: 'SUPER_ADMIN',
});

export const PORTAL_ALLOWED_ROLES = Object.freeze([
  ROLES.EMPLOYEE,
  ROLES.SUPERVISOR,
  ROLES.HR_MANAGER,
  ROLES.SUPER_ADMIN,
]);

export const HR_PORTAL_ROLES = Object.freeze([
  ROLES.HR_MANAGER,
  ROLES.SUPER_ADMIN,
]);

export const TRACKING_STATES = Object.freeze([
  {
    value: 'WORKING',
    label: 'Working',
    hint: 'Active at assigned workstation',
  },
  {
    value: 'MOVING_AROUND',
    label: 'Moving Around',
    hint: 'On-site transit between bays or stores',
  },
  {
    value: 'BOUNDARY_CASE',
    label: 'Boundary Case',
    hint: 'Near geofence edge (5-min grace warning)',
  },
  {
    value: 'LEFT_WORK',
    label: 'Left Work',
    hint: 'Off-site or idle (10-min halt warning)',
  },
]);

export const ATTENDANCE_STATUS_META = Object.freeze({
  PRESENT: { label: 'Present', tone: 'success' },
  IN_PROGRESS: { label: 'Active Shift', tone: 'info' },
  HALF_DAY: { label: 'Half Day', tone: 'warning' },
  ON_LEAVE: { label: 'On Leave', tone: 'teal' },
  ABSENT: { label: 'Absent', tone: 'danger' },
  REQUIRES_HR_REVIEW: { label: 'Needs Review', tone: 'warning' },
});

export const LEAVE_TYPES = Object.freeze([
  { value: 'ANNUAL', label: 'Annual Leave' },
  { value: 'CASUAL', label: 'Casual Leave' },
  { value: 'SICK', label: 'Sick Leave' },
  { value: 'UNPAID', label: 'Unpaid Leave' },
]);
