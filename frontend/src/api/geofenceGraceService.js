const AUTHORIZATIONS_KEY = 'hr_geofence_grace_authorizations';
const USAGE_KEY = 'hr_geofence_grace_usage';
const AUDIT_KEY = 'hr_geofence_grace_audit';
const SETTINGS_KEY = 'hr_geofence_grace_settings';

const DEFAULT_SETTINGS = {
  enabled: true,
  weekends: [0, 6],
  holidays: [],
  gpsAccuracyMeters: 100,
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getGraceSettings() {
  return { ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY, {}) };
}

export function saveGraceSettings(settings) {
  const next = { ...getGraceSettings(), ...settings };
  write(SETTINGS_KEY, next);
  return next;
}

export function getGraceAuthorizations() {
  return read(AUTHORIZATIONS_KEY, []);
}

export function getGraceUsage() {
  return read(USAGE_KEY, []);
}

export function getGraceAuditLog() {
  return read(AUDIT_KEY, []);
}

function addAudit(action, authorization, previousValues = null) {
  const audit = getGraceAuditLog();
  audit.unshift({
    id: `grace-audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    authorizationId: authorization.id,
    employeeId: authorization.employeeId,
    actor: 'Current administrator',
    timestamp: new Date().toISOString(),
    previousValues,
    newValues: { ...authorization },
  });
  write(AUDIT_KEY, audit);
}

function getStatus(authorization, now = new Date()) {
  if (authorization.deletedAt || authorization.status === 'Revoked') return 'Revoked';
  if (!authorization.enabled) return 'Disabled';
  if (authorization.type === 'daily') {
    const today = now.toISOString().slice(0, 10);
    if (today < authorization.validFrom) return 'Scheduled';
    if (today > authorization.validUntil) return 'Expired';
    const used = getDailyUsage(authorization.id, today);
    return used >= authorization.dailyMinutes ? 'Exhausted' : 'Active';
  }
  const start = new Date(`${authorization.startDate}T${authorization.startTime}`);
  const end = new Date(`${authorization.endDate}T${authorization.endTime}`);
  if (now < start) return 'Scheduled';
  if (now > end) return 'Expired';
  return 'Active';
}

export function listGraceAuthorizations() {
  return getGraceAuthorizations().map((authorization) => ({
    ...authorization,
    status: getStatus(authorization),
  }));
}

function getDailyUsage(authorizationId, date) {
  return getGraceUsage()
    .filter((entry) => entry.authorizationId === authorizationId && entry.date === date)
    .reduce((total, entry) => total + entry.minutes, 0);
}

function overlaps(candidate, existing) {
  if (candidate.employeeId !== existing.employeeId || candidate.status === 'Revoked' || existing.status === 'Revoked') return false;
  if (candidate.type === 'daily' || existing.type === 'daily') {
    return candidate.type === existing.type && candidate.validFrom <= existing.validUntil && candidate.validUntil >= existing.validFrom;
  }
  return new Date(`${candidate.startDate}T${candidate.startTime}`) <= new Date(`${existing.endDate}T${existing.endTime}`)
    && new Date(`${candidate.endDate}T${candidate.endTime}`) >= new Date(`${existing.startDate}T${existing.startTime}`);
}

export function saveGraceAuthorization(payload, employees, existingId = null) {
  const employee = employees.find((item) => item.id === payload.employeeId);
  if (!employee) throw new Error('Select a valid employee.');
  if (!payload.reason?.trim()) throw new Error('Authorization reason is required.');
  const existing = getGraceAuthorizations();
  const candidate = {
    ...payload,
    id: existingId || `grace-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    employeeId: employee.id,
    employeeCode: employee.employee_code,
    employeeName: employee.name,
    department: employee.department_code,
    enabled: payload.enabled !== false,
    status: 'Active',
    createdAt: payload.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    dailyMinutes: payload.type === 'daily' ? Number(payload.dailyMinutes) : null,
  };
  if (candidate.type === 'daily' && (!candidate.dailyMinutes || candidate.dailyMinutes <= 0)) throw new Error('Daily grace duration must be greater than zero.');
  const others = existing.filter((item) => item.id !== existingId);
  if (others.some((item) => overlaps(candidate, { ...item, status: getStatus(item) }))) throw new Error('This authorization overlaps an existing authorization for the employee.');
  write(AUTHORIZATIONS_KEY, existingId ? existing.map((item) => item.id === existingId ? candidate : item) : [candidate, ...existing]);
  addAudit(existingId ? 'Updated' : 'Created', candidate);
  return { ...candidate, status: getStatus(candidate) };
}

export function setGraceAuthorizationState(id, enabled, reason = '') {
  const records = getGraceAuthorizations();
  const current = records.find((item) => item.id === id);
  if (!current) throw new Error('Authorization not found.');
  const next = { ...current, enabled, status: enabled ? 'Active' : 'Disabled', updatedAt: new Date().toISOString(), stateReason: reason };
  write(AUTHORIZATIONS_KEY, records.map((item) => item.id === id ? next : item));
  addAudit(enabled ? 'Enabled' : 'Disabled', next, current);
  return next;
}

export function revokeGraceAuthorization(id, reason = '') {
  const records = getGraceAuthorizations();
  const current = records.find((item) => item.id === id);
  if (!current) throw new Error('Authorization not found.');
  const next = { ...current, enabled: false, status: 'Revoked', revokedAt: new Date().toISOString(), revocationReason: reason, updatedAt: new Date().toISOString() };
  write(AUTHORIZATIONS_KEY, records.map((item) => item.id === id ? next : item));
  addAudit('Revoked', next, current);
  return next;
}

export function validateOutdoorAttendance({ employeeId, timestamp = new Date(), insideGeofence, accuracyMeters }) {
  if (insideGeofence) return { allowed: true, reason: 'Inside the normal geofence.' };
  const settings = getGraceSettings();
  if (!settings.enabled) return { allowed: false, reason: 'Geofence grace period management is disabled.' };
  if (accuracyMeters > settings.gpsAccuracyMeters) return { allowed: false, reason: 'GPS accuracy is insufficient for attendance validation.' };
  const current = listGraceAuthorizations().filter((item) => item.employeeId === employeeId && item.status === 'Active');
  const temporary = current.find((item) => item.type === 'temporary');
  if (temporary) return { allowed: true, authorizationId: temporary.id, reason: 'Temporary outdoor work authorization.' };
  const daily = current.find((item) => item.type === 'daily');
  if (!daily) return { allowed: false, reason: 'No valid outdoor attendance authorization is active.' };
  const date = timestamp.toISOString().slice(0, 10);
  const day = timestamp.getDay();
  if (daily.weekdays && !daily.weekdays.includes(day)) return { allowed: false, reason: 'This is not an applicable grace period day.' };
  if (settings.holidays.includes(date)) return { allowed: false, reason: 'Company holiday grace period is not available.' };
  const currentTime = timestamp.toTimeString().slice(0, 5);
  if (daily.allowedFrom && currentTime < daily.allowedFrom) return { allowed: false, reason: 'Attendance is outside the configured grace period window.' };
  if (daily.allowedUntil && currentTime > daily.allowedUntil) return { allowed: false, reason: 'Attendance is outside the configured grace period window.' };
  const used = getDailyUsage(daily.id, date);
  if (used >= daily.dailyMinutes) return { allowed: false, reason: 'Daily outdoor grace allowance has been exhausted.' };
  return { allowed: true, authorizationId: daily.id, remainingMinutes: daily.dailyMinutes - used, reason: 'Daily time-based grace period.' };
}

export function recordGraceUsage({ authorizationId, employeeId, start, end, attendanceEventId }) {
  const authorization = getGraceAuthorizations().find((item) => item.id === authorizationId);
  if (!authorization || getStatus(authorization) !== 'Active') throw new Error('Authorization is not active.');
  const startDate = new Date(start);
  const endDate = new Date(end);
  const minutes = Math.max(0, Math.round((endDate - startDate) / 60000));
  const date = startDate.toISOString().slice(0, 10);
  const used = getDailyUsage(authorizationId, date);
  if (authorization.type === 'daily' && used + minutes > authorization.dailyMinutes) throw new Error('Daily grace allowance exceeded.');
  const entry = { id: `grace-usage-${Date.now()}`, authorizationId, employeeId, date, start, end, minutes, attendanceEventId };
  write(USAGE_KEY, [entry, ...getGraceUsage()]);
  addAudit('Usage recorded', authorization);
  return entry;
}
