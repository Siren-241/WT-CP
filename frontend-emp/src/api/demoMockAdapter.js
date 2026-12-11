import { decodeToken } from '@auth/tokenUtils';

const STORAGE_KEY = 'emp_portal_demo_state_v1';
const DEMO_PASSWORD_DEFAULT = 'Password@123';

function toBase64Url(obj) {
  const json = JSON.stringify(obj);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createDemoJwt(user) {
  const header = toBase64Url({ alg: 'HS256', typ: 'JWT' });
  const payload = toBase64Url({
    sub: user.employeeCode,
    employeeCode: user.employeeCode,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    departmentCode: user.departmentCode,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
  });
  return `${header}.${payload}.demo_signature`;
}

function buildSeedState() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const pad = (n) => String(n).padStart(2, '0');
  const todayDay = now.getDate();

  const makeRecordsFor = (employeeCode, shiftName, baseCheckInHour) => {
    const list = [];
    const maxDay = Math.max(1, todayDay - 1);
    for (let d = maxDay; d >= 1; d -= 1) {
      const dateObj = new Date(y, m - 1, d);
      if (dateObj.getDay() === 0) continue; // Skip Sundays
      const iso = `${y}-${pad(m)}-${pad(d)}`;
      const isHalf = d === 4;
      const isAbsent = d === 6;
      const status = isAbsent ? 'ABSENT' : isHalf ? 'HALF_DAY' : 'PRESENT';
      const regularMins = isAbsent ? 0 : isHalf ? 240 : 480;
      const otMins = !isAbsent && !isHalf && d % 3 === 0 ? 30 : 0;

      list.push({
        id: `SES-${employeeCode}-${iso}`,
        sessionId: `SES-${employeeCode}-${iso}`,
        employeeCode,
        attendanceDate: iso,
        checkInTime: isAbsent ? null : `${iso}T${pad(baseCheckInHour)}:02:00.000Z`,
        checkOutTime: isAbsent
          ? null
          : `${iso}T${pad(baseCheckInHour + (isHalf ? 4 : 9))}:${otMins ? '30' : '05'}:00.000Z`,
        source: d % 4 === 0 ? 'KIOSK' : 'WEB',
        shift: shiftName,
        totalRegularMinutes: regularMins,
        totalOvertimeMinutes: otMins,
        status,
      });
    }
    return list;
  };

  return {
    passwords: {
      'EMP-9402': DEMO_PASSWORD_DEFAULT,
      'HR-101': DEMO_PASSWORD_DEFAULT,
    },
    users: {
      'EMP-9402': {
        employeeCode: 'EMP-9402',
        firstName: 'Aarav',
        lastName: 'Kulkarni',
        email: 'aarav.kulkarni@factory-ops.in',
        phone: '+91 98220 44120',
        role: 'EMPLOYEE',
        departmentCode: 'ASSEMBLY-A',
        departmentName: 'Assembly Line A',
        shiftId: 'SHIFT-DAY-A',
        shiftName: 'Day Shift A',
        baseSalary: 38000,
        salaryType: 'MONTHLY',
        isActive: true,
        hasBiometricData: true,
      },
      'HR-101': {
        employeeCode: 'HR-101',
        firstName: 'Meera',
        lastName: 'Deshmukh',
        email: 'meera.hr@factory-ops.in',
        phone: '+91 98220 11223',
        role: 'HR_MANAGER',
        departmentCode: 'HR-OPS',
        departmentName: 'Human Resources',
        shiftId: 'SHIFT-GEN',
        shiftName: 'General Office Shift',
        baseSalary: 62000,
        salaryType: 'MONTHLY',
        isActive: true,
        hasBiometricData: true,
      },
    },
    shifts: [
      {
        id: 'SHIFT-DAY-A',
        shiftName: 'Day Shift A',
        startTime: '08:00:00',
        endTime: '17:00:00',
        scheduledDurationMinutes: 480,
        breakDurationMinutes: 60,
        gracePeriodMinutes: 15,
        otLimitBufferMinutes: 120,
      },
      {
        id: 'SHIFT-GEN',
        shiftName: 'General Office Shift',
        startTime: '09:00:00',
        endTime: '18:00:00',
        scheduledDurationMinutes: 480,
        breakDurationMinutes: 60,
        gracePeriodMinutes: 15,
        otLimitBufferMinutes: 90,
      },
    ],
    departments: [
      {
        departmentCode: 'ASSEMBLY-A',
        name: 'Assembly Line A',
        isMobileEnabled: true,
      },
      {
        departmentCode: 'HR-OPS',
        name: 'Human Resources',
        isMobileEnabled: true,
      },
    ],
    settings: {
      mobileAttendanceEnabled: true,
      allowedWifiSsids: ['FACTORY-CORP', 'ASSEMBLY-WIFI'],
      allowedWifiBssids: [],
      allowedIpSubnets: ['10.20.0.0/16'],
      geofenceLatitude: 18.5204,
      geofenceLongitude: 73.8567,
      geofenceRadiusMeters: 250,
      retentionPeriodDays: 90,
    },
    records: [
      ...makeRecordsFor('EMP-9402', 'Day Shift A', 8),
      ...makeRecordsFor('HR-101', 'General Office Shift', 9),
    ],
    leaves: [
      {
        id: 'LV-DEMO-101',
        employeeCode: 'EMP-9402',
        leaveType: 'CASUAL',
        startDate: `${y}-${pad(m)}-03`,
        endDate: `${y}-${pad(m)}-03`,
        reason: 'Family appointment',
        status: 'APPROVED',
        createdAt: new Date(y, m - 1, 1).toISOString(),
      },
      {
        id: 'LV-DEMO-102',
        employeeCode: 'EMP-9402',
        leaveType: 'SICK',
        startDate: `${y}-${pad(m)}-${pad(Math.min(28, todayDay + 3))}`,
        endDate: `${y}-${pad(m)}-${pad(Math.min(28, todayDay + 3))}`,
        reason: 'Dental follow-up',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'LV-DEMO-HR-1',
        employeeCode: 'HR-101',
        leaveType: 'ANNUAL',
        startDate: `${y}-${pad(m)}-${pad(Math.min(28, todayDay + 5))}`,
        endDate: `${y}-${pad(m)}-${pad(Math.min(28, todayDay + 5))}`,
        reason: 'Personal leave',
        status: 'APPROVED',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.users && parsed.records) {
        return parsed;
      }
    }
  } catch {
    // Fall back to default seed state
  }
  const seed = buildSeedState();
  saveState(seed);
  return seed;
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function parseBody(data) {
  if (!data) return {};
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const obj = {};
    data.forEach((value, key) => {
      obj[key] = value;
    });
    return obj;
  }
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }
  return data;
}

function getCallerFromHeaders(config, state) {
  const authHeader =
    config.headers?.Authorization ||
    config.headers?.authorization ||
    '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  const payload = token ? decodeToken(token) : null;
  const code = payload?.employeeCode || payload?.sub || '';
  return state.users[code] || null;
}

function makeResponse(config, status, data, extraHeaders = {}) {
  const response = {
    data,
    status,
    statusText: status >= 400 ? 'Error' : 'OK',
    headers: { 'content-type': 'application/json', ...extraHeaders },
    config,
    request: {},
  };

  if (status >= 400) {
    const error = new Error(data?.message || `Request failed with status code ${status}`);
    error.config = config;
    error.response = response;
    error.isAxiosError = true;
    return Promise.reject(error);
  }
  return Promise.resolve(response);
}

function buildHolidaysForMonth(year, month) {
  const list = [];
  const pad = (n) => String(n).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let d = 1; d <= lastDay; d += 1) {
    const dt = new Date(Date.UTC(year, month - 1, d));
    if (dt.getUTCDay() === 0) {
      list.push({
        id: `SUN-${year}-${pad(month)}-${pad(d)}`,
        holidayDate: `${year}-${pad(month)}-${pad(d)}`,
        description: 'Sunday',
        type: 'SUNDAY',
        source: 'Calendar',
      });
    }
  }
  list.push({
    id: `FAC-${year}-${pad(month)}-19`,
    holidayDate: `${year}-${pad(month)}-19`,
    description: 'Plant Preventive Maintenance Off',
    type: 'COMPANY',
    source: 'Calendar',
  });
  if (Number(month) === 12) {
    list.push({
      id: `NAT-${year}-12-25`,
      holidayDate: `${year}-12-25`,
      description: 'Christmas',
      type: 'NATIONAL',
      source: 'Calendar',
    });
  }
  return list;
}

export default async function demoMockAdapter(config) {
  await new Promise((r) => setTimeout(r, 140));

  const state = loadState();
  const method = String(config.method || 'get').toUpperCase();
  const rawUrl = String(config.url || '');
  const [pathOnly, queryPart] = rawUrl.split('?');
  const path = pathOnly.replace(/^\/api\/v1/, '') || '/';
  const search = new URLSearchParams(queryPart || '');
  if (config.params && typeof config.params === 'object') {
    Object.entries(config.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        search.set(k, String(v));
      }
    });
  }
  const body = parseBody(config.data);

  // 1. Auth Login
  if (path === '/auth/login' && method === 'POST') {
    const identifier = String(body.employeeCode || body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const matchedUser = Object.values(state.users).find(
      (u) =>
        u.employeeCode.toLowerCase() === identifier ||
        u.email.toLowerCase() === identifier
    );
    if (!matchedUser || state.passwords[matchedUser.employeeCode] !== password) {
      return makeResponse(config, 401, {
        success: false,
        message: 'Invalid employee code or password',
      });
    }

    const token = createDemoJwt(matchedUser);
    return makeResponse(config, 200, {
      success: true,
      data: {
        token,
        refreshToken: `demo-refresh-${matchedUser.employeeCode}`,
        user: {
          employeeCode: matchedUser.employeeCode,
          firstName: matchedUser.firstName,
          lastName: matchedUser.lastName,
          email: matchedUser.email,
          role: matchedUser.role,
          departmentCode: matchedUser.departmentCode,
        },
      },
    });
  }

  // 2. Refresh token
  if (path === '/auth/refresh' && method === 'POST') {
    const rt = String(body.refreshToken || '');
    const code = rt.replace(/^demo-refresh-/, '');
    const matchedUser = state.users[code];
    if (!matchedUser) {
      return makeResponse(config, 401, { success: false, message: 'Invalid refresh token' });
    }
    return makeResponse(config, 200, {
      success: true,
      data: {
        token: createDemoJwt(matchedUser),
        refreshToken: rt,
      },
    });
  }

  if (path === '/auth/logout' && method === 'POST') {
    return makeResponse(config, 200, { success: true });
  }

  const caller = getCallerFromHeaders(config, state);
  if (!caller) {
    return makeResponse(config, 401, { success: false, message: 'Authentication required' });
  }

  // 3. Current user profile
  if (path === '/auth/me' && method === 'GET') {
    return makeResponse(config, 200, {
      success: true,
      data: {
        employee_code: caller.employeeCode,
        first_name: caller.firstName,
        last_name: caller.lastName,
        email: caller.email,
        phone: caller.phone,
        role: caller.role,
        department_code: caller.departmentCode,
        department_name: caller.departmentName,
        shift_id: caller.shiftId,
        shift_name: caller.shiftName,
        base_salary: caller.baseSalary,
        salary_type: caller.salaryType,
        is_active: caller.isActive,
      },
    });
  }

  // 4. Change Password
  if (path === '/auth/change-password' && method === 'POST') {
    if (state.passwords[caller.employeeCode] !== body.currentPassword) {
      return makeResponse(config, 400, { success: false, message: 'Current password does not match' });
    }
    state.passwords[caller.employeeCode] = body.newPassword;
    saveState(state);
    return makeResponse(config, 200, { success: true, message: 'Password updated successfully.' });
  }

  // 5. Employee detail
  if (path.startsWith('/employees/') && method === 'GET') {
    const code = decodeURIComponent(path.split('/').pop());
    const emp = state.users[code] || caller;
    return makeResponse(config, 200, { success: true, data: emp });
  }

  // 6. Metadata
  if (path === '/shifts' && method === 'GET') {
    return makeResponse(config, 200, state.shifts);
  }
  if (path === '/departments' && method === 'GET') {
    return makeResponse(config, 200, state.departments);
  }
  if (path === '/settings' && method === 'GET') {
    return makeResponse(config, 200, state.settings);
  }

  // 7. Attendance recent
  if (path === '/attendance/recent' && method === 'GET') {
    const rows = state.records.filter((r) => r.employeeCode === caller.employeeCode);
    return makeResponse(config, 200, { success: true, data: rows.slice(0, 10) });
  }

  // 8. Attendance records + CSV export
  if (path === '/attendance/records' && method === 'GET') {
    const targetCode = search.get('employeeCode') || caller.employeeCode;
    const startDate = search.get('startDate');
    const endDate = search.get('endDate');
    let rows = state.records.filter((r) => r.employeeCode === targetCode);
    if (startDate) rows = rows.filter((r) => r.attendanceDate >= startDate);
    if (endDate) rows = rows.filter((r) => r.attendanceDate <= endDate);

    if (search.get('format') === 'csv') {
      const csv = [
        'Date,Shift,CheckIn,CheckOut,Source,RegularMinutes,OvertimeMinutes,Status',
        ...rows.map(
          (r) =>
            `${r.attendanceDate},"${r.shift}",${r.checkInTime || ''},${r.checkOutTime || ''},${r.source},${r.totalRegularMinutes},${r.totalOvertimeMinutes},${r.status}`
        ),
      ].join('\r\n');
      return makeResponse(
        config,
        200,
        new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
        { 'content-type': 'text/csv; charset=utf-8' }
      );
    }

    const page = Number(search.get('page') || 1);
    const limit = Number(search.get('limit') || 15);
    const totalRecords = rows.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
    const slice = rows.slice((page - 1) * limit, page * limit);
    return makeResponse(config, 200, {
      success: true,
      data: slice,
      pagination: { totalRecords, currentPage: page, totalPages },
    });
  }

  // 9. Verify face check-in
  if (path === '/attendance/verify-face' && method === 'POST') {
    const today = new Date().toISOString().slice(0, 10);
    const existing = state.records.find(
      (r) => r.employeeCode === caller.employeeCode && r.status === 'IN_PROGRESS'
    );
    if (existing) {
      return makeResponse(config, 409, {
        success: false,
        message: 'An active attendance session already exists for today.',
      });
    }
    const newSession = {
      id: `SES-${Date.now()}`,
      sessionId: `SES-${Date.now()}`,
      employeeCode: caller.employeeCode,
      attendanceDate: today,
      checkInTime: new Date().toISOString(),
      checkOutTime: null,
      source: body.source || 'WEB',
      shift: caller.shiftName,
      totalRegularMinutes: 0,
      totalOvertimeMinutes: 0,
      status: 'IN_PROGRESS',
    };
    state.records.unshift(newSession);
    saveState(state);
    return makeResponse(config, 200, {
      success: true,
      matched: true,
      confidenceScore: 0.99,
      data: {
        sessionId: newSession.sessionId,
        checkInTime: newSession.checkInTime,
        status: 'IN_PROGRESS',
      },
    });
  }

  // 10. Ping
  if (path === '/attendance/ping' && method === 'POST') {
    return makeResponse(config, 200, {
      success: true,
      recorded: Array.isArray(body.pings) ? body.pings.length : 1,
    });
  }

  // 11. Check-out
  if (path === '/attendance/check-out' && method === 'POST') {
    const idx = state.records.findIndex(
      (r) =>
        (r.sessionId === body.sessionId || r.id === body.sessionId) &&
        r.employeeCode === caller.employeeCode
    );
    const checkOutTime = new Date().toISOString();
    let regularMins = 60;
    let otMins = 0;
    if (idx !== -1) {
      const startMs = new Date(state.records[idx].checkInTime).getTime();
      const totalMins = Math.max(1, Math.round((Date.now() - startMs) / 60000));
      regularMins = Math.min(480, totalMins);
      otMins = Math.max(0, totalMins - 480);
      state.records[idx] = {
        ...state.records[idx],
        checkOutTime,
        totalRegularMinutes: regularMins,
        totalOvertimeMinutes: otMins,
        status: 'PRESENT',
      };
      saveState(state);
    }
    return makeResponse(config, 200, {
      success: true,
      data: {
        sessionId: body.sessionId,
        checkOutTime,
        totalRegularMinutes: regularMins,
        totalOvertimeMinutes: otMins,
        status: 'PRESENT',
      },
    });
  }

  // 12. Leaves GET / POST / DELETE
  if (path === '/attendance/leaves' && method === 'GET') {
    const targetCode = search.get('employeeCode') || caller.employeeCode;
    const rows = state.leaves.filter((l) => l.employeeCode === targetCode);
    return makeResponse(config, 200, {
      success: true,
      data: rows,
      pagination: { totalRecords: rows.length, currentPage: 1, totalPages: 1 },
    });
  }

  if (path === '/attendance/leaves' && method === 'POST') {
    const overlap = state.leaves.some(
      (l) =>
        l.employeeCode === caller.employeeCode &&
        l.status !== 'REJECTED' &&
        l.status !== 'CANCELLED' &&
        !(body.endDate < l.startDate || body.startDate > l.endDate)
    );
    if (overlap) {
      return makeResponse(config, 409, {
        success: false,
        message: 'Dates overlap with an existing leave request.',
      });
    }
    const created = {
      id: `LV-${Date.now()}`,
      employeeCode: caller.employeeCode,
      leaveType: body.leaveType || 'ANNUAL',
      startDate: body.startDate,
      endDate: body.endDate,
      reason: body.reason || '',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    state.leaves.unshift(created);
    saveState(state);
    return makeResponse(config, 201, { success: true, data: created });
  }

  if (path.startsWith('/attendance/leaves/') && method === 'DELETE') {
    const id = decodeURIComponent(path.split('/').pop());
    state.leaves = state.leaves.filter((l) => l.id !== id);
    saveState(state);
    return makeResponse(config, 200, { success: true, data: { id } });
  }

  // 13. Holidays
  if (path === '/calendar/holidays' && method === 'GET') {
    const now = new Date();
    const year = Number(search.get('year') || now.getFullYear());
    const month = Number(search.get('month') || now.getMonth() + 1);
    return makeResponse(config, 200, {
      success: true,
      data: buildHolidaysForMonth(year, month),
    });
  }

  return makeResponse(config, 200, { success: true, data: {} });
}
