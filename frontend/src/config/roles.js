/* ── ROLES ──────────────────────────────────────────────────
   Single source of truth for all role constants.
   Import this file wherever a role string is needed.
──────────────────────────────────────────────────────────── */
export const ROLES = {
  HR_MANAGER:  'HR_MANAGER',
  SUPER_ADMIN: 'SUPER_ADMIN',
};

/** All valid role values as an array — useful for validation */
export const ALL_ROLES = Object.values(ROLES);
