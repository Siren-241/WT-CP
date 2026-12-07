import api from './axiosInstance';
import { ROLES } from '@config/roles';
import { ENV } from '@config/env';

/**
 * Creates a valid base64-encoded mock JWT payload for offline / dev demo testing.
 */
function createMockToken(user) {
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

const authService = {
  /**
   * POST /auth/login
   * @param {{ email?: string, employeeCode?: string, password: string }} credentials
   * @returns {{ accessToken, refreshToken, user }}
   */
  login: async (credentials) => {
    try {
      const payload = {
        employeeCode: (credentials.employeeCode || credentials.email || '').trim(),
        email: (credentials.email || credentials.employeeCode || '').trim(),
        password: credentials.password,
      };

      const response = await api.post('/auth/login', payload);
      const resData = response.data?.data || response.data;

      const accessToken = resData.token || resData.accessToken;
      const refreshToken = resData.refreshToken;
      const rawUser = resData.user || {};

      const user = {
        id: rawUser.id || rawUser.employeeCode || rawUser.sub || 'user-1',
        employeeCode: rawUser.employeeCode || rawUser.id,
        name: rawUser.name || [rawUser.firstName, rawUser.lastName].filter(Boolean).join(' ') || rawUser.employeeCode || 'User',
        email: rawUser.email || credentials.email,
        role: rawUser.role,
        departmentCode: rawUser.departmentCode,
      };

      return {
        accessToken,
        refreshToken,
        user,
      };
    } catch (error) {
      // If error is from an actual backend response (e.g. 401 Invalid credentials, 400), propagate it!
      if (error.response?.data || !ENV.USE_MOCKS) {
        throw error;
      }

      // Backend server completely unreachable / offline fallback for demo testing
      const isSuperAdmin = credentials.email?.toLowerCase().includes('admin') || credentials.employeeCode?.toLowerCase().includes('admin');
      const role = isSuperAdmin ? ROLES.SUPER_ADMIN : ROLES.HR_MANAGER;
      const user = {
        id: isSuperAdmin ? 'EMP-TEST-ADMIN' : 'EMP-HR-01',
        employeeCode: isSuperAdmin ? 'EMP-TEST-ADMIN' : 'EMP-HR-01',
        name: isSuperAdmin ? 'Alex Admin (Super Admin)' : 'Sarah Miller (HR Manager)',
        email: credentials.email || (isSuperAdmin ? 'emp-test-mail@example.com' : 'jane.hr@factory.com'),
        role,
      };

      const accessToken = createMockToken(user);
      return {
        accessToken,
        refreshToken: `refresh-${accessToken}`,
        user,
      };
    }
  },

  /**
   * POST /auth/logout
   */
  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Offline fallback
    }
  },

  /**
   * POST /auth/refresh
   * @param {string} refreshToken
   * @returns {{ accessToken, refreshToken }}
   */
  refreshToken: async (refreshToken) => {
    try {
      const response = await api.post('/auth/refresh', { refreshToken });
      const resData = response.data?.data || response.data;
      return {
        accessToken: resData.token || resData.accessToken,
        refreshToken: resData.refreshToken || refreshToken,
      };
    } catch {
      return {
        accessToken: refreshToken.replace('refresh-', ''),
        refreshToken,
      };
    }
  },

  /**
   * GET /auth/me — fetch current user profile
   * @returns {{ id, name, email, role }}
   */
  getCurrentUser: async () => {
    try {
      const response = await api.get('/auth/me');
      const resData = response.data?.data || response.data;
      return resData;
    } catch {
      return null;
    }
  },

  /**
   * POST /auth/change-password
   * @param {{ currentPassword: string, newPassword: string }} payload
   */
  changePassword: async ({ currentPassword, newPassword }) => {
    const response = await api.post('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return response.data?.data ?? response.data;
  },
};

export default authService;
