import { ROLES } from '@config/roles';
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

let departments = loadOrSeed('departments', INITIAL_DEPARTMENTS);
let employees = loadOrSeed('employees', INITIAL_EMPLOYEES);
let shifts = loadOrSeed('shifts', INITIAL_SHIFTS);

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
      }, 120); // Small artificial latency for realistic UI spinners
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
      }, 120);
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

    if (method === 'POST' && path === '/auth/refresh') {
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
            e.department.toLowerCase().includes(q)
        );
      }

      if (params.department) {
        filtered = filtered.filter((e) => e.department === params.department);
      }

      if (params.status && params.status !== 'ALL') {
        filtered = filtered.filter((e) => e.status === params.status);
      }

      const total = filtered.length;
      const page = Math.max(1, parseInt(params.page || 1, 10));
      const limit = Math.max(1, parseInt(params.limit || 10, 10));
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
      const newEmp = {
        id: `emp-${Date.now()}`,
        name: body.name || 'Unnamed Employee',
        email: body.email || 'employee@enterprise.internal',
        department: body.department || 'Engineering',
        role: body.role || 'Staff Member',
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
      employees[idx] = { ...employees[idx], ...body, id };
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
      return respond(departments);
    }

    const deptMatch = path.match(/^\/departments\/([^/]+)$/);
    if (method === 'GET' && deptMatch) {
      const id = deptMatch[1];
      const found = departments.find((d) => d.id === id);
      if (found) return respond(found);
      return fail('Department not found', 404);
    }

    if (method === 'POST' && path === '/departments') {
      const newDept = {
        id: `dept-${Date.now()}`,
        name: body.name || 'New Department',
        code: body.code || 'DEPT',
        manager: body.manager || 'Unassigned',
        employeeCount: 0,
        description: body.description || '',
      };
      departments = [...departments, newDept];
      persist('departments', departments);
      return respond(newDept, 201);
    }

    if (method === 'PUT' && deptMatch) {
      const id = deptMatch[1];
      const idx = departments.findIndex((d) => d.id === id);
      if (idx === -1) return fail('Department not found', 404);
      departments[idx] = { ...departments[idx], ...body, id };
      persist('departments', departments);
      return respond(departments[idx]);
    }

    if (method === 'DELETE' && deptMatch) {
      const id = deptMatch[1];
      departments = departments.filter((d) => d.id !== id);
      persist('departments', departments);
      return respond({ success: true, message: 'Department deleted' });
    }

    // ── SHIFTS ENDPOINTS ─────────────────────────────────────────
    if (method === 'GET' && path === '/shifts') {
      let filtered = [...shifts];
      if (params.department) {
        filtered = filtered.filter((s) => s.department === params.department);
      }
      return respond({
        data: filtered,
        total: filtered.length,
        page: 1,
        limit: 50,
        totalPages: 1,
      });
    }

    const shiftMatch = path.match(/^\/shifts\/([^/]+)$/);
    if (method === 'GET' && shiftMatch) {
      const id = shiftMatch[1];
      const found = shifts.find((s) => s.id === id);
      if (found) return respond(found);
      return fail('Shift not found', 404);
    }

    if (method === 'POST' && path === '/shifts') {
      const newShift = {
        id: `sh-${Date.now()}`,
        title: body.title || 'General Shift',
        department: body.department || 'Operations',
        startTime: body.startTime || '09:00',
        endTime: body.endTime || '17:00',
        date: body.date || new Date().toISOString().split('T')[0],
        capacity: body.capacity || 5,
        assignees: body.assignees || [],
      };
      shifts = [...shifts, newShift];
      persist('shifts', shifts);
      return respond(newShift, 201);
    }

    const assignMatch = path.match(/^\/shifts\/([^/]+)\/assign$/);
    if (method === 'POST' && assignMatch) {
      const id = assignMatch[1];
      const idx = shifts.findIndex((s) => s.id === id);
      if (idx === -1) return fail('Shift not found', 404);
      shifts[idx].assignees = body.employeeIds || [];
      persist('shifts', shifts);
      return respond(shifts[idx]);
    }

    // ── EXPORT ENDPOINTS ─────────────────────────────────────────
    if (method === 'GET' && path === '/export/employees/csv') {
      const csv = [
        'ID,Name,Email,Department,Role,Status,JoinDate',
        ...employees.map(
          (e) => `"${e.id}","${e.name}","${e.email}","${e.department}","${e.role}","${e.status}","${e.joinDate}"`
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
