/* ── ROUTE CONSTANTS ─────────────────────────────────────────
   Centralised path registry — no magic strings in components.
──────────────────────────────────────────────────────────── */
export const ROUTES = {
  // Public
  LOGIN:        '/login',
  UNAUTHORIZED: '/unauthorized',
  NOT_FOUND:    '/404',

  // Shared (authenticated)
  DASHBOARD: '/dashboard',

  // Attendance operations
  ATTENDANCE: {
    TERMINAL: '/attendance/terminal',
  },

  // HR Module
  HR: {
    ROOT:               '/hr',
    EMPLOYEES:          '/hr/employees',
    EMPLOYEE_DETAIL:    '/hr/employees/:id',
    EMPLOYEE_CREATE:    '/hr/employees/new',
    EMPLOYEE_EDIT:      '/hr/employees/:id/edit',
    DEPARTMENTS:        '/hr/departments',
    DEPARTMENT_FORM:    '/hr/departments/:id?',
    SHIFTS:             '/hr/shifts',
    SHIFT_ASSIGN:       '/hr/shifts/:id/assign',
    ATTENDANCE:         '/hr/attendance',
    LEAVES:             '/hr/leaves',
    EXPORT:             '/hr/export',
    PASSKEYS:           '/hr/passkeys',
  },

  // Admin Module
  ADMIN: {
    ROOT:             '/admin',
    SYSTEM_SETTINGS:  '/admin/settings',
    USER_MANAGEMENT:  '/admin/users',
    AUDIT_LOGS:       '/admin/audit',
  },
};

/** Build a concrete path by replacing :param tokens */
export function buildPath(template, params = {}) {
  return Object.entries(params).reduce(
    (path, [key, val]) => path.replace(`:${key}`, val),
    template
  );
}
