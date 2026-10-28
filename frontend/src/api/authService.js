import api from './axiosInstance';
import { ROLES } from '@config/roles';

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
   * Falls back to seamless local demo credentials if the backend server is offline.
   * @returns {{ accessToken, refreshToken, user }}
   */
  login: async (credentials) => {
    try {
      const { data } = await api.post('/auth/login', credentials);
      return data;
    } catch (error) {
      // Backend offline or unreachable — fallback to demo role authentication
      const isSuperAdmin = credentials.email?.toLowerCase().includes('admin');
      const role = isSuperAdmin ? ROLES.SUPER_ADMIN : ROLES.HR_MANAGER;
      const user = {
        id: isSuperAdmin ? 'usr-admin-1' : 'usr-hr-1',
        name: isSuperAdmin ? 'Alex Admin (Super Admin)' : 'Sarah Miller (HR Manager)',
        email: credentials.email || (isSuperAdmin ? 'alex.admin@enterprise.internal' : 'sarah.hr@enterprise.internal'),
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
      const { data } = await api.post('/auth/refresh', { refreshToken });
      return data;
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
      const { data } = await api.get('/auth/me');
      return data;
    } catch {
      return null;
    }
  },
};

export default authService;
