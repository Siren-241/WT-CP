import api from './axiosInstance';

const authService = {
  /**
   * POST /auth/login
   * @param {{ email?: string, employeeCode?: string, password: string }} credentials
   * @returns {{ accessToken, refreshToken, user }}
   */
  login: async (credentials) => {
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

    if (!accessToken || !refreshToken || !rawUser.role) {
      throw new Error('The server returned an invalid login response.');
    }

    const user = {
      id: rawUser.id || rawUser.employeeCode || rawUser.sub,
      employeeCode: rawUser.employeeCode || rawUser.id,
      name: rawUser.name || [rawUser.firstName, rawUser.lastName].filter(Boolean).join(' ') || rawUser.employeeCode,
      email: rawUser.email || credentials.email,
      role: rawUser.role,
      departmentCode: rawUser.departmentCode,
    };

    return { accessToken, refreshToken, user };
  },

  /**
   * POST /auth/logout
   */
  logout: async () => {
    await api.post('/auth/logout');
  },

  /**
   * POST /auth/refresh-token
   * @param {string} refreshToken
   * @returns {{ accessToken, refreshToken }}
   */
  refreshToken: async (refreshToken) => {
    const response = await api.post('/auth/refresh-token', { refreshToken });
    const resData = response.data?.data || response.data;
    const accessToken = resData.token || resData.accessToken;
    if (!accessToken) throw new Error('The server did not issue a refreshed access token.');
    return {
      accessToken,
      refreshToken: resData.refreshToken || refreshToken,
    };
  },

  /**
   * GET /auth/me — fetch current user profile
   * @returns {{ id, name, email, role }}
   */
  getCurrentUser: async () => {
    const response = await api.get('/auth/me');
    return response.data?.data || response.data;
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
