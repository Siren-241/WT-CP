import api from './axiosInstance';

const employeeService = {
  async getEmployee(employeeCode) {
    const response = await api.get(`/employees/${encodeURIComponent(employeeCode)}`);
    return response.data?.data ?? response.data;
  },

  async getShifts() {
    const response = await api.get('/shifts');
    const data = response.data?.data ?? response.data;
    return Array.isArray(data) ? data : [];
  },

  async getDepartments() {
    const response = await api.get('/departments');
    const data = response.data?.data ?? response.data;
    return Array.isArray(data) ? data : [];
  },

  async getSettings() {
    const response = await api.get('/settings');
    return response.data?.data ?? response.data;
  },

  async enrollBiometrics(employeeCode, formData) {
    const response = await api.post(
      `/employees/${encodeURIComponent(employeeCode)}/biometrics`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data?.data ?? response.data;
  },
};

export default employeeService;
