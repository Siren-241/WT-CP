/**
 * Factory Configuration — Single Source of Truth
 * 
 * Enforces the exact 3 factory shifts and 3 factory departments across the application.
 */

// ── EXACT THREE DEPARTMENTS ──────────────────────────────────────────
export const FACTORY_DEPARTMENTS = [
  {
    id: 'dept-hr',
    department_code: 'HR',
    name: 'HR Department',
    manager: 'Sarah Miller',
    location: 'Admin Building - Floor 2',
    description: 'Human Resources, workforce compliance, plant safety & payroll',
    allow_mobile_punch: true,
    employeeCount: 0,
  },
  {
    id: 'dept-it',
    department_code: 'IT',
    name: 'IT Department',
    manager: 'Alex Johnson',
    location: 'Tech Hub - Bay 3',
    description: 'Industrial automation, network infrastructure & hardware systems',
    allow_mobile_punch: true,
    employeeCount: 0,
  },
  {
    id: 'dept-factory',
    department_code: 'FACTORY',
    name: 'Factory Department',
    manager: 'Marcus Brody',
    location: 'Main Plant Floor - Sector A-D',
    description: 'Factory floor assembly lines, machining, robotics & plant operations',
    allow_mobile_punch: false,
    employeeCount: 0,
  },
];

// Valid department codes set for validation
export const VALID_DEPARTMENT_CODES = ['HR', 'IT', 'FACTORY'];

// Department select options
export const DEPARTMENT_OPTIONS = [
  { value: 'HR', label: 'HR Department' },
  { value: 'IT', label: 'IT Department' },
  { value: 'FACTORY', label: 'Factory Department' },
];

// ── EXACT THREE SHIFTS ───────────────────────────────────────────────
export const FACTORY_SHIFTS = [
  {
    id: 'shift-morning',
    shift_code: 'MORN',
    name: 'Morning Shift',
    title: 'Morning Shift',
    startTime: '06:00',
    endTime: '14:00',
    description: 'Early morning manufacturing, assembly operations, and morning intake',
    color: 'amber',
    breakDurationMins: 30,
    overtimeBufferMins: 15,
    maxOtHours: 4,
    status: 'ACTIVE',
    activeWorkers: 0,
  },
  {
    id: 'shift-evening',
    shift_code: 'EVE',
    name: 'Evening Shift',
    title: 'Evening Shift',
    startTime: '14:00',
    endTime: '22:00',
    description: 'Afternoon to night production runs, equipment maintenance, and dispatch',
    color: 'indigo',
    breakDurationMins: 30,
    overtimeBufferMins: 15,
    maxOtHours: 4,
    status: 'ACTIVE',
    activeWorkers: 0,
  },
  {
    id: 'shift-general',
    shift_code: 'GEN',
    name: 'General Shift',
    title: 'General Shift',
    startTime: '09:00',
    endTime: '18:00',
    description: 'Standard office hours, HR administration, engineering, and IT support',
    color: 'emerald',
    breakDurationMins: 60,
    overtimeBufferMins: 30,
    maxOtHours: 2,
    status: 'ACTIVE',
    activeWorkers: 0,
  },
];

// Valid shift codes set for validation
export const VALID_SHIFT_CODES = ['MORN', 'EVE', 'GEN'];

// Shift select options
export const SHIFT_OPTIONS = [
  { value: 'MORN', label: 'Morning Shift (06:00 – 14:00)' },
  { value: 'EVE', label: 'Evening Shift (14:00 – 22:00)' },
  { value: 'GEN', label: 'General Shift (09:00 – 18:00)' },
];

/**
 * Normalizes any legacy or arbitrary department input into one of the 3 valid codes:
 * 'HR', 'IT', or 'FACTORY'
 */
export function normalizeDepartmentCode(deptInput) {
  if (!deptInput) return 'FACTORY';
  const val = String(deptInput).trim().toUpperCase();

  if (val === 'HR' || val.includes('HUMAN') || val.includes('HR-ADMIN') || val.includes('HR-SAFE')) {
    return 'HR';
  }
  if (
    val === 'IT' ||
    val.includes('TECH') ||
    val.includes('MAINT') ||
    val.includes('ENGINEERING') ||
    val.includes('ROBOT')
  ) {
    return 'IT';
  }
  // All other production, logistics, QA, assembly belong to Factory Department
  return 'FACTORY';
}

/**
 * Returns the human-readable department name for a code or raw string
 */
export function getDepartmentName(deptCode) {
  const code = normalizeDepartmentCode(deptCode);
  const found = FACTORY_DEPARTMENTS.find((d) => d.department_code === code);
  return found ? found.name : 'Factory Department';
}

/**
 * Normalizes any legacy or arbitrary shift input into one of the 3 valid codes:
 * 'MORN', 'EVE', or 'GEN'
 */
export function normalizeShiftCode(shiftInput) {
  if (!shiftInput) return 'MORN';
  const val = String(shiftInput).trim().toUpperCase();

  if (val === 'MORN' || val.includes('MORN') || val.includes('SH-01') || val.includes('ALPHA')) {
    return 'MORN';
  }
  if (val === 'EVE' || val.includes('EVE') || val.includes('SH-02') || val.includes('BETA')) {
    return 'EVE';
  }
  if (
    val === 'GEN' ||
    val.includes('GEN') ||
    val.includes('DAY') ||
    val.includes('NIGHT') ||
    val.includes('SH-03') ||
    val.includes('GAMMA')
  ) {
    return 'GEN';
  }
  return 'MORN';
}

/**
 * Returns the shift object for a code or raw string
 */
export function getShiftByCode(shiftCode, currentShifts = FACTORY_SHIFTS) {
  const code = normalizeShiftCode(shiftCode);
  return (
    currentShifts.find((s) => s.shift_code === code || s.id === code) ||
    FACTORY_SHIFTS.find((s) => s.shift_code === code) ||
    FACTORY_SHIFTS[0]
  );
}

/**
 * Validates shift timings (format HH:MM, start != end)
 */
export function validateShiftTimings(startTime, endTime) {
  if (!startTime || !endTime) {
    return { valid: false, error: 'Start time and end time are required' };
  }
  const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
  if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
    return { valid: false, error: 'Time must be in valid HH:MM format' };
  }
  if (startTime === endTime) {
    return { valid: false, error: 'Shift start time and end time cannot be identical' };
  }
  return { valid: true };
}
