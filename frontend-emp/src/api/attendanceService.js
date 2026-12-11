import api from './axiosInstance';
import { toISODate } from '@utils/formatters';

const LOCAL_SESSIONS_KEY_PREFIX = 'emp_local_sessions_';
const LOCAL_LEAVES_KEY_PREFIX = 'emp_local_leaves_';

function readLocalList(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalList(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveLocalSessionCache(employeeCode, session) {
  if (!employeeCode || !session?.sessionId) return;
  const key = `${LOCAL_SESSIONS_KEY_PREFIX}${employeeCode}`;
  const current = readLocalList(key).filter((item) => item.sessionId !== session.sessionId);
  writeLocalList(key, [session, ...current].slice(0, 60));
}

export function getLocalSessionCache(employeeCode) {
  if (!employeeCode) return [];
  return readLocalList(`${LOCAL_SESSIONS_KEY_PREFIX}${employeeCode}`);
}

export function clearLocalEmployeeCache(employeeCode) {
  if (!employeeCode) return;
  try {
    localStorage.removeItem(`${LOCAL_SESSIONS_KEY_PREFIX}${employeeCode}`);
    localStorage.removeItem(`attendance_ping_queue_${employeeCode}`);
  } catch {
    // Ignore storage removal errors
  }
}

export function saveLocalLeaveCache(employeeCode, leave) {
  if (!employeeCode || !leave?.id) return;
  const key = `${LOCAL_LEAVES_KEY_PREFIX}${employeeCode}`;
  const current = readLocalList(key).filter((item) => item.id !== leave.id);
  writeLocalList(key, [leave, ...current]);
}

export function getLocalLeaveCache(employeeCode) {
  if (!employeeCode) return [];
  return readLocalList(`${LOCAL_LEAVES_KEY_PREFIX}${employeeCode}`);
}

export function removeLocalLeaveCache(employeeCode, leaveId) {
  if (!employeeCode || !leaveId) return;
  const key = `${LOCAL_LEAVES_KEY_PREFIX}${employeeCode}`;
  writeLocalList(
    key,
    readLocalList(key).filter((item) => item.id !== leaveId)
  );
}

const attendanceService = {
  /**
   * Fetch attendance records from GET /api/v1/attendance/records.
   * Handles 403 cleanly if the untouched backend still restricts this route to HR/Admin.
   */
  async getRecords(params = {}) {
    try {
      const response = await api.get('/attendance/records', { params });
      const rawRows = Array.isArray(response.data?.data) ? response.data.data : [];
      const scopedRows = params.employeeCode
        ? rawRows.filter((r) => {
            const code = r.employeeCode || r.employee_code;
            return !code || code === params.employeeCode;
          })
        : rawRows;
      return {
        restricted: false,
        data: scopedRows,
        pagination: response.data?.pagination ?? {
          totalRecords: 0,
          currentPage: params.page || 1,
          totalPages: 0,
        },
      };
    } catch (error) {
      if (error?.response?.status === 403) {
        return {
          restricted: true,
          data: [],
          pagination: { totalRecords: 0, currentPage: 1, totalPages: 0 },
        };
      }
      throw error;
    }
  },

  /**
   * Fetch recent punches from GET /api/v1/attendance/recent, strictly scoped client-side
   * to the logged-in employeeCode (because backend /recent currently omits employee filtering).
   */
  async getRecentForEmployee(employeeCode) {
    const response = await api.get('/attendance/recent');
    const rows = Array.isArray(response.data?.data) ? response.data.data : [];
    const normalized = rows
      .filter((r) => (r.employee_code || r.employeeCode) === employeeCode)
      .map((r) => {
        const checkIn = r.checkInTime || r.check_in_time || null;
        const checkOut = r.checkOutTime || r.check_out_time || null;
        const derivedMinutes =
          checkIn && checkOut
            ? Math.max(0, Math.round((new Date(checkOut) - new Date(checkIn)) / 60000))
            : 0;
        return {
          sessionId: r.id || r.sessionId,
          employeeCode: r.employee_code || r.employeeCode,
          attendanceDate:
            r.attendanceDate || (checkIn ? toISODate(new Date(checkIn)) : toISODate()),
          checkInTime: checkIn,
          checkOutTime: checkOut,
          source: r.source,
          shift: r.shift,
          totalRegularMinutes: r.totalRegularMinutes ?? derivedMinutes,
          totalOvertimeMinutes: r.totalOvertimeMinutes ?? 0,
          status: r.status,
        };
      });
    return normalized;
  },

  async exportRecordsCsv(params = {}) {
    const response = await api.get('/attendance/records', {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
      headers: { Accept: 'text/csv' },
    });
    return response.data;
  },

  async verifyFace(formData) {
    const response = await api.post('/attendance/verify-face', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return {
      ...(response.data?.data ?? response.data),
      matched: response.data?.matched ?? true,
      confidenceScore: response.data?.confidenceScore ?? 1,
      message: response.data?.message,
    };
  },

  async recordPing(payload) {
    const response = await api.post('/attendance/ping', payload);
    return response.data;
  },

  async checkOut(payload) {
    const response = await api.post('/attendance/check-out', payload);
    return response.data?.data ?? response.data;
  },

  async getLeaves(params = {}) {
    try {
      const response = await api.get('/attendance/leaves', { params });
      const rawRows = Array.isArray(response.data?.data) ? response.data.data : [];
      const scopedRows = params.employeeCode
        ? rawRows.filter((r) => {
            const code = r.employeeCode || r.employee_code;
            return !code || code === params.employeeCode;
          })
        : rawRows;
      return {
        restricted: false,
        data: scopedRows,
        pagination: response.data?.pagination ?? {
          totalRecords: 0,
          currentPage: params.page || 1,
          totalPages: 0,
        },
      };
    } catch (error) {
      if (error?.response?.status === 403) {
        return {
          restricted: true,
          data: [],
          pagination: { totalRecords: 0, currentPage: 1, totalPages: 0 },
        };
      }
      throw error;
    }
  },

  async createLeave(payload) {
    const response = await api.post('/attendance/leaves', payload);
    return response.data?.data ?? response.data;
  },

  async cancelLeave(leaveId) {
    const response = await api.delete(`/attendance/leaves/${encodeURIComponent(leaveId)}`);
    return response.data?.data ?? response.data;
  },

  async getPayrollSummary(params = {}) {
    const response = await api.get('/payroll/summary', { params });
    return response.data?.data ?? response.data;
  },
};

export default attendanceService;
