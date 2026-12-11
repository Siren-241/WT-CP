import { ENV } from '@config/env';

export function decodeToken(token) {
  try {
    const base64Payload = token.split('.')[1];
    const decoded = atob(base64Payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const payload = decodeToken(token);
  if (!payload || !payload.exp) return true;
  return payload.exp * 1000 < Date.now() + 10_000;
}

export function extractUser(token) {
  const payload = decodeToken(token);
  if (!payload) return null;
  const employeeCode = payload.employeeCode ?? payload.sub ?? payload.id ?? '';
  const name =
    payload.name ||
    [payload.firstName, payload.lastName].filter(Boolean).join(' ') ||
    employeeCode ||
    'Employee';

  return {
    id: employeeCode,
    employeeCode,
    name,
    firstName: payload.firstName || '',
    lastName: payload.lastName || '',
    email: payload.email || '',
    role: payload.role || '',
    departmentCode: payload.departmentCode || '',
  };
}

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
