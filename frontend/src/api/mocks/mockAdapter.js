import { ROLES } from '@config/roles';
import {
  FACTORY_DEPARTMENTS,
  FACTORY_SHIFTS,
  normalizeDepartmentCode,
  normalizeShiftCode,
  validateShiftTimings,
  getDepartmentName,
} from '@config/factoryConfig';
import {
  INITIAL_DEPARTMENTS,
  INITIAL_EMPLOYEES,
  INITIAL_SHIFTS,
} from './mockData';

// In-memory stateful store with localStorage persistence across refreshes
const STORAGE_PREFIX = 'hr_mock_';

function loadOrSeed(key, seed) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? JSON.parse(raw) : seed;
  } catch {
    return seed;
  }
}

function persist(key, data) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(data));
  } catch {
    // Ignore storage quota
  }
}

function normalizeEmployeeRecord(emp) {
  const normDept = normalizeDepartmentCode(emp.department_code || emp.department);
  const normShift = normalizeShiftCode(emp.shift_id || emp.shift);
  return {
    ...emp,
    department_code: normDept,
    department: getDepartmentName(normDept),
    shift_id: normShift,
  };
}

// Initialize & auto-migrate stored data to enforce the 3 shifts & 3 departments
let rawEmployees = loadOrSeed('employees', INITIAL_EMPLOYEES);
let employees = Array.isArray(rawEmployees) ? rawEmployees.map(normalizeEmployeeRecord) : INITIAL_EMPLOYEES;

let rawDepts = loadOrSeed('departments', INITIAL_DEPARTMENTS);
let departments = FACTORY_DEPARTMENTS.map((canonical) => {
  const match = Array.isArray(rawDepts)
    ? rawDepts.find((d) => normalizeDepartmentCode(d.code || d.department_code || d.name) === canonical.department_code)
    : null;
  const count = employees.filter((e) => e.department_code === canonical.department_code).length;
  return {
    id: canonical.id,
    name: canonical.name,
    code: canonical.department_code,
    manager: match?.manager || canonical.manager,
    location: match?.location || canonical.location,
    description: canonical.description,
    allow_mobile_punch: match?.allow_mobile_punch ?? canonical.allow_mobile_punch,
    employeeCount: count,
  };
});

let rawShifts = loadOrSeed('shifts', INITIAL_SHIFTS);
let shifts = FACTORY_SHIFTS.map((canonical) => {
  const match = Array.isArray(rawShifts)
    ? rawShifts.find((s) => normalizeShiftCode(s.shift_code || s.name || s.id) === canonical.shift_code)
    : null;
  const assigned = employees
    .filter((e) => normalizeShiftCode(e.shift_id) === canonical.shift_code)
    .map((e) => e.id);

  return {
    id: canonical.id,
    name: canonical.name,
    title: canonical.name,
    shift_code: canonical.shift_code,
    startTime: match?.startTime || canonical.startTime,
    endTime: match?.endTime || canonical.endTime,
    description: canonical.description,
    breakDurationMins: Number(match?.breakDurationMins) || canonical.breakDurationMins,
    overtimeBufferMins: Number(match?.overtimeBufferMins) || canonical.overtimeBufferMins,
    maxOtHours: Number(match?.maxOtHours) || canonical.maxOtHours,
    status: 'ACTIVE',
    capacity: 50,
    assignees: assigned,
    assignedEmployeeIds: assigned,
    activeWorkers: assigned.length,
  };
});

persist('departments', departments);
persist('shifts', shifts);
persist('employees', employees);

/**
 * Generate a decodable mock JWT token with role claims
 */
function createMockJwt(user) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600, // 7 days
    })
  );
  return `${header}.${payload}.mockSignature`;
}

/**
 * Normalizes URL paths by stripping protocol, domain, and trailing slashes
 */
function cleanPath(url = '') {
  let path = url.replace(/^https?:\/\/[^/]+/, '');
  // Strip /api or /api/v1 prefix
  path = path.replace(/^\/api\/v1/, '').replace(/^\/api/, '');
  // Normalize query params
  const [pathname] = path.split('?');
  return pathname.replace(/\/$/, '') || '/';
}

/**
 * Axios Mock Adapter Dispatcher
 */
export function mockAdapter(config) {
  return new Promise((resolve, reject) => {
    const method = (config.method || 'get').toUpperCase();
    const path = cleanPath(config.url);
    const params = config.params || {};

    let body = {};
    if (config.data) {
      try {
        body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      } catch {
        body = {};
      }
    }

    const respond = (data, status = 200) => {
      setTimeout(() => {
        resolve({
          data,
          status,
          statusText: 'OK',
          headers: { 'content-type': 'application/json' },
          config,
        });
      }, 100);
    };

    const fail = (message, status = 400) => {
      setTimeout(() => {
        const err = new Error(message);
        err.response = {
          data: { message, error: message },
          status,
          statusText: 'Error',
          headers: {},
          config,
        };
        reject(err);
      }, 100);
    };

    // ── AUTH ENDPOINTS ───────────────────────────────────────────
    if (method === 'POST' && path === '/auth/login') {
      const email = body.email || '';
      const isSuperAdmin = email.toLowerCase().includes('admin');
      const role = isSuperAdmin ? ROLES.SUPER_ADMIN : ROLES.HR_MANAGER;

      const user = {
        id: isSuperAdmin ? 'usr-admin-1' : 'usr-hr-1',
        name: isSuperAdmin ? 'Alex Johnson (Super Admin)' : 'Sarah Miller (HR Manager)',
        email: email || (isSuperAdmin ? 'admin@company.com' : 'hr@company.com'),
        role,
      };

      const accessToken = createMockJwt(user);
      return respond({
        accessToken,
        refreshToken: `refresh-${accessToken}`,
        user,
      });
    }

    if (method === 'POST' && path === '/auth/logout') {
      return respond({ success: true, message: 'Logged out successfully' });
    }

    if (method === 'POST' && path === '/auth/refresh-token') {
      const refreshToken = body.refreshToken || '';
      const token = refreshToken.replace('refresh-', '') || 'refreshed-token';
      return respond({ accessToken: token, refreshToken });
    }

    if (method === 'GET' && path === '/auth/me') {
      return respond({
        id: 'usr-current',
        name: 'Sarah Miller',
        email: 'sarah.hr@enterprise.internal',
        role: ROLES.HR_MANAGER,
      });
    }

    // ── EMPLOYEES ENDPOINTS ──────────────────────────────────────
    if (method === 'GET' && path === '/employees') {
      let filtered = [...employees];

      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            (e.department && e.department.toLowerCase().includes(q)) ||
            (e.department_code && e.department_code.toLowerCase().includes(q))
        );
      }

      if (params.department) {
        const norm = normalizeDepartmentCode(params.department);
        filtered = filtered.filter(
          (e) => e.department_code === norm || e.department === params.department
        );
      }

      if (params.status && params.status !== 'ALL') {
        filtered = filtered.filter((e) => e.status === params.status);
      }

      const total = filtered.length;
      const page = Math.max(1, parseInt(params.page || 1, 10));
      const limit = Math.max(1, parseInt(params.limit || 50, 10));
      const totalPages = Math.ceil(total / limit) || 1;
      const start = (page - 1) * limit;
      const paginated = filtered.slice(start, start + limit);

      return respond({
        data: paginated,
        total,
        page,
        limit,
        totalPages,
      });
    }

    // GET /employees/:id
    const empMatch = path.match(/^\/employees\/([^/]+)$/);
    if (method === 'GET' && empMatch) {
      const id = empMatch[1];
      const found = employees.find((e) => e.id === id);
      if (found) return respond(found);
      return fail('Employee not found', 404);
    }

    // POST /employees
    if (method === 'POST' && path === '/employees') {
      const normDept = normalizeDepartmentCode(body.department || body.department_code);
      const normShift = normalizeShiftCode(body.shift_id || body.shift);

      const newEmp = {
        id: `emp-${Date.now()}`,
        name: body.name || 'Unnamed Employee',
        email: body.email || 'employee@factory.internal',
        department_code: normDept,
        department: getDepartmentName(normDept),
        shift_id: normShift,
        role: body.role || 'Production Staff',
        status: body.status || 'ACTIVE',
        phone: body.phone || '+1 555-0100',
        joinDate: body.joinDate || new Date().toISOString().split('T')[0],
      };
      employees = [newEmp, ...employees];
      persist('employees', employees);
      return respond(newEmp, 201);
    }

    // PUT /employees/:id
    if (method === 'PUT' && empMatch) {
      const id = empMatch[1];
      const idx = employees.findIndex((e) => e.id === id);
      if (idx === -1) return fail('Employee not found', 404);

      const normDept = body.department || body.department_code
        ? normalizeDepartmentCode(body.department || body.department_code)
        : employees[idx].department_code;

      const normShift = body.shift_id || body.shift
        ? normalizeShiftCode(body.shift_id || body.shift)
        : employees[idx].shift_id;

      employees[idx] = {
        ...employees[idx],
        ...body,
        id,
        department_code: normDept,
        department: getDepartmentName(normDept),
        shift_id: normShift,
      };
      persist('employees', employees);
      return respond(employees[idx]);
    }

    // DELETE /employees/:id
    if (method === 'DELETE' && empMatch) {
      const id = empMatch[1];
      employees = employees.filter((e) => e.id !== id);
      persist('employees', employees);
      return respond({ success: true, message: 'Employee deleted' });
    }

    // ── DEPARTMENTS ENDPOINTS ────────────────────────────────────
    if (method === 'GET' && path === '/departments') {
      // Recalculate employee counts
      const updatedDepts = departments.map((d) => ({
        ...d,
        employeeCount: employees.filter((e) => e.department_code === d.code).length,
      }));
      return respond(updatedDepts);
    }

    const deptMatch = path.match(/^\/departments\/([^/]+)$/);
    if (method === 'GET' && deptMatch) {
      const id = deptMatch[1];
      const found = departments.find(
        (d) => d.id === id || d.code === id.toUpperCase()
      );
      if (found) {
        return respond({
          ...found,
          employeeCount: employees.filter((e) => e.department_code === found.code).length,
        });
      }
      return fail('Department not found', 404);
    }

    // POST /departments — RESTRICTED TO EXACT 3 DEPARTMENTS
    if (method === 'POST' && path === '/departments') {
      return fail(
        'Creation of additional departments is restricted. Factory operates strictly with HR, IT, and Factory departments.',
        400
      );
    }

    if (method === 'PUT' && deptMatch) {
      const id = deptMatch[1];
      const idx = departments.findIndex(
        (d) => d.id === id || d.code === id.toUpperCase()
      );
      if (idx === -1) return fail('Department not found', 404);

      departments[idx] = {
        ...departments[idx],
        ...body,
        id: departments[idx].id,
        code: departments[idx].code,
        name: departments[idx].name,
      };
      persist('departments', departments);
      return respond(departments[idx]);
    }

    if (method === 'DELETE' && deptMatch) {
      return fail('The core factory departments cannot be deleted.', 400);
    }

    // ── SHIFTS ENDPOINTS ─────────────────────────────────────────
    if (method === 'GET' && path === '/shifts') {
      let result = shifts.map((s) => {
        const assignees = employees
          .filter((e) => normalizeShiftCode(e.shift_id) === s.shift_code && e.status !== 'TERMINATED')
          .map((e) => e.id);
        return {
          ...s,
          assignees,
          assignedEmployeeIds: assignees,
          activeWorkers: assignees.length,
        };
      });

      if (params.department) {
        const deptNorm = normalizeDepartmentCode(params.department);
        result = result.map((s) => {
          const deptAssignees = employees
            .filter((e) => normalizeShiftCode(e.shift_id) === s.shift_code && e.department_code === deptNorm)
            .map((e) => e.id);
          return {
            ...s,
            assignees: deptAssignees,
            assignedEmployeeIds: deptAssignees,
            activeWorkers: deptAssignees.length,
          };
        });
      }

      return respond({
        data: result,
        total: result.length,
        page: 1,
        limit: 50,
        totalPages: 1,
      });
    }

    const shiftMatch = path.match(/^\/shifts\/([^/]+)$/);
    if (method === 'GET' && shiftMatch) {
      const id = shiftMatch[1];
      const found = shifts.find(
        (s) => s.id === id || s.shift_code === normalizeShiftCode(id)
      );
      if (found) {
        const assignees = employees
          .filter((e) => normalizeShiftCode(e.shift_id) === found.shift_code && e.status !== 'TERMINATED')
          .map((e) => e.id);
        return respond({
          ...found,
          assignees,
          assignedEmployeeIds: assignees,
          activeWorkers: assignees.length,
        });
      }
      return fail('Shift not found', 404);
    }

    // POST /shifts — CREATE NEW SHIFT
    if (method === 'POST' && path === '/shifts') {
      const shiftName = body.shiftName || body.name;
      if (!shiftName) {
        return fail('Shift name is required', 400);
      }
      const newShift = {
        id: `shift-${Date.now()}`,
        name: shiftName,
        shift_code: body.shift_code || shiftName.slice(0, 4).toUpperCase(),
        startTime: body.startTime || '06:00',
        endTime: body.endTime || '14:00',
        breakDurationMins: Number(body.breakDurationMinutes || body.breakDurationMins || 30),
        overtimeBufferMins: Number(body.otLimitBufferMinutes || body.overtimeBufferMins || 15),
        maxOtHours: Number(body.maxOtHours || 4),
        description: body.description || 'Configured shift schedule.',
      };
      shifts.push(newShift);
      persist('shifts', shifts);
      return respond(newShift);
    }

    // DELETE /shifts/:id — DELETE SHIFT
    if (method === 'DELETE' && shiftMatch) {
      const id = shiftMatch[1];
      const idx = shifts.findIndex(
        (s) => s.id === id || s.shift_code === normalizeShiftCode(id)
      );
      if (idx === -1) return fail('Shift not found', 404);
      const [removed] = shifts.splice(idx, 1);
      persist('shifts', shifts);
      employees.forEach((e) => {
        if (e.shift_id === id || normalizeShiftCode(e.shift_id) === removed.shift_code) {
          e.shift_id = null;
          e.shiftId = null;
        }
      });
      persist('employees', employees);
      return respond({ id: removed.id, shiftName: removed.name });
    }

    // PUT /shifts/:id — UPDATE SHIFT TIMINGS
    if (method === 'PUT' && shiftMatch) {
      const id = shiftMatch[1];
      const idx = shifts.findIndex(
        (s) => s.id === id || s.shift_code === normalizeShiftCode(id)
      );
      if (idx === -1) return fail('Shift not found', 404);

      if (body.startTime || body.endTime) {
        const st = body.startTime || shifts[idx].startTime;
        const et = body.endTime || shifts[idx].endTime;
        const validation = validateShiftTimings(st, et);
        if (!validation.valid) {
          return fail(validation.error, 400);
        }
      }

      shifts[idx] = {
        ...shifts[idx],
        ...body,
        id: shifts[idx].id,
        shift_code: shifts[idx].shift_code,
        name: shifts[idx].name,
      };
      persist('shifts', shifts);
      return respond(shifts[idx]);
    }

    // POST /shifts/:id/assign — ASSIGN EMPLOYEES TO SHIFT
    const assignMatch = path.match(/^\/shifts\/([^/]+)\/assign$/);
    if (method === 'POST' && assignMatch) {
      const id = assignMatch[1];
      const shiftIdx = shifts.findIndex(
        (s) => s.id === id || s.shift_code === normalizeShiftCode(id)
      );
      if (shiftIdx === -1) return fail('Shift not found', 404);

      const targetShiftCode = shifts[shiftIdx].shift_code;
      const employeeIds = Array.isArray(body.employeeIds) ? body.employeeIds : [];

      // Validate all employee IDs exist
      const idSet = new Set(employeeIds);
      employees = employees.map((emp) => {
        if (idSet.has(emp.id)) {
          return { ...emp, shift_id: targetShiftCode };
        }
        return emp;
      });

      shifts[shiftIdx].assignees = employeeIds;
      shifts[shiftIdx].assignedEmployeeIds = employeeIds;
      shifts[shiftIdx].activeWorkers = employeeIds.length;

      persist('employees', employees);
      persist('shifts', shifts);

      return respond(shifts[shiftIdx]);
    }

    if (method === 'DELETE' && shiftMatch) {
      return fail('The core factory shifts cannot be deleted.', 400);
    }

    // ── EXPORT ENDPOINTS ─────────────────────────────────────────
    if (method === 'GET' && path === '/export/employees/csv') {
      const csv = [
        'ID,Name,Email,Department,Role,Shift,Status,JoinDate',
        ...employees.map(
          (e) => `"${e.id}","${e.name}","${e.email}","${e.department}","${e.role}","${e.shift_id}","${e.status}","${e.joinDate}"`
        ),
      ].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      return resolve({
        data: blob,
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'text/csv' },
        config,
      });
    }

    if (method === 'GET' && path === '/export/employees/pdf') {
      const blob = new Blob(['%PDF-1.4 Mock Employee Summary PDF Report Document'], {
        type: 'application/pdf',
      });
      return resolve({
        data: blob,
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/pdf' },
        config,
      });
    }

    // Fallback if not matched
    fail(`Mock endpoint not found: ${method} ${path}`, 404);
  });
}
