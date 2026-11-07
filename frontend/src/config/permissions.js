import { ROLES } from './roles';

/* ── PERMISSION MATRIX ───────────────────────────────────────
   Structure: PERMISSIONS[role][resource] = Set of allowed actions
   Actions: 'view' | 'create' | 'edit' | 'delete' | 'export'
──────────────────────────────────────────────────────────── */
export const PERMISSIONS = {
  [ROLES.HR_MANAGER]: {
    employees:   new Set(['view', 'create', 'edit', 'delete']),
    departments: new Set(['view', 'create', 'edit', 'delete']),
    shifts:      new Set(['view', 'create', 'edit', 'delete']),
    export:      new Set(['view', 'export']),
    settings:    new Set(['view', 'edit']),
    users:       new Set([]),
    auditLogs:   new Set([]),
    dashboard:   new Set(['view']),
  },
  [ROLES.SUPER_ADMIN]: {
    employees:   new Set(['view', 'create', 'edit', 'delete']),
    departments: new Set(['view', 'create', 'edit', 'delete']),
    shifts:      new Set(['view', 'create', 'edit', 'delete']),
    export:      new Set(['view', 'export']),
    settings:    new Set(['view', 'edit']),
    users:       new Set(['view', 'create', 'edit', 'delete']),
    auditLogs:   new Set(['view']),
    dashboard:   new Set(['view']),
  },
};

/**
 * Check if a role has permission for an action on a resource.
 * @param {string} role       - e.g. 'HR_MANAGER'
 * @param {string} action     - e.g. 'edit'
 * @param {string} resource   - e.g. 'employees'
 * @returns {boolean}
 */
export function hasPermission(role, action, resource) {
  return PERMISSIONS[role]?.[resource]?.has(action) ?? false;
}
