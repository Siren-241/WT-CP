import { ENV } from '@config/env';

/* ── TOKEN UTILITIES ─────────────────────────────────────────
   Handles all JWT encode/decode and localStorage persistence.
──────────────────────────────────────────────────────────── */

/** Decode a JWT payload without verifying signature (client-side only). */
export function decodeToken(token) {
  try {
    const base64Payload = token.split('.')[1];
    const decoded = atob(base64Payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

/** Returns true if the token is expired (or invalid). */
export function isTokenExpired(token) {
  const payload = decodeToken(token);
  if (!payload || !payload.exp) return true;
  // Compare with current time (add 10s buffer for clock skew)
  return payload.exp * 1000 < Date.now() + 10_000;
}

/** Extract the user role from the JWT payload. */
export function extractRole(token) {
  const payload = decodeToken(token);
  return payload?.role ?? null;
}

/** Extract user info from the JWT payload. */
export function extractUser(token) {
  const payload = decodeToken(token);
  if (!payload) return null;
  const name =
    payload.name ||
    [payload.firstName, payload.lastName].filter(Boolean).join(' ') ||
    payload.employeeCode ||
    'User';
  return {
    id:           payload.sub ?? payload.id ?? payload.employeeCode,
    employeeCode: payload.employeeCode ?? payload.sub ?? payload.id,
    name,
    firstName:    payload.firstName,
    lastName:     payload.lastName,
    email:        payload.email,
    role:         payload.role,
    departmentCode: payload.departmentCode,
  };
}

// ── localStorage helpers ────────────────────────────────────

export function getStoredToken() {
  return localStorage.getItem(ENV.TOKEN_KEY);
}

export function setStoredToken(token) {
  localStorage.setItem(ENV.TOKEN_KEY, token);
}

export function getStoredRefreshToken() {
  return localStorage.getItem(ENV.REFRESH_TOKEN_KEY);
}

export function setStoredRefreshToken(token) {
  localStorage.setItem(ENV.REFRESH_TOKEN_KEY, token);
}

export function clearStoredTokens() {
  localStorage.removeItem(ENV.TOKEN_KEY);
  localStorage.removeItem(ENV.REFRESH_TOKEN_KEY);
}
