import api from './axiosInstance';

function normalizeUser(raw = {}) {
  const employeeCode = raw.employeeCode || raw.employee_code || raw.id || '';
  const firstName = raw.firstName || raw.first_name || '';
  const lastName = raw.lastName || raw.last_name || '';
  const name =
    raw.name ||
    [firstName, lastName].filter(Boolean).join(' ') ||
    employeeCode ||
    'Employee';

  return {
    id: raw.id || employeeCode,
    employeeCode,
    firstName,
    lastName,
    name,
    email: raw.email || '',
    phone: raw.phone || '',
    role: raw.role || '',
    departmentCode: raw.departmentCode || raw.department_code || '',
    departmentName: raw.departmentName || raw.department_name || '',
    shiftId: raw.shiftId || raw.shift_id || '',
    shiftName: raw.shiftName || raw.shift_name || '',
    baseSalary: raw.baseSalary ?? raw.base_salary ?? null,
    salaryType: raw.salaryType || raw.salary_type || 'MONTHLY',
    isActive: raw.isActive ?? raw.is_active ?? true,
  };
}

const authService = {
  async login(credentials) {
    const identifier = (credentials.employeeCode || credentials.email || '').trim();
    const response = await api.post('/auth/login', {
      employeeCode: identifier,
      email: identifier,
      password: credentials.password,
    });
    const resData = response.data?.data ?? response.data;
    const accessToken = resData.token || resData.accessToken;
    const refreshToken = resData.refreshToken;
    const user = normalizeUser(resData.user || {});

    return { accessToken, refreshToken, user };
  },

  async refreshToken(refreshToken) {
    const response = await api.post('/auth/refresh', { refreshToken });
    const resData = response.data?.data ?? response.data;
    return {
      accessToken: resData.token || resData.accessToken,
      refreshToken: resData.refreshToken || refreshToken,
    };
  },

  async getCurrentUser() {
    const response = await api.get('/auth/me');
    const resData = response.data?.data ?? response.data;
    return normalizeUser(resData);
  },

  async changePassword({ currentPassword, newPassword }) {
    const response = await api.post('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return response.data?.data ?? response.data;
  },

  async logout() {
    try {
      await api.post('/auth/logout', { closeAttendanceSession: true });
    } catch {
      // Clear local session regardless of network response
    }
  },
};

export default authService;
