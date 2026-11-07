import api from './axiosInstance';

const shiftService = {
  /** GET /shifts?page=&department=&startDate=&endDate= */
  getShifts: async (params = {}) => {
    const response = await api.get('/shifts', { params });
    return response.data?.data ?? response.data;
  },

  /** GET /shifts/:id */
  getShift: async (id) => {
    const response = await api.get(`/shifts/${id}`);
    return response.data?.data ?? response.data;
  },

  /** POST /shifts */
  createShift: async (payload) => {
    const response = await api.post('/shifts', payload);
    return response.data?.data ?? response.data;
  },

  /** POST /shifts/:id/assign  — assign employees to a shift */
  assignShift: async (id, employeeIds) => {
    const response = await api.post(`/shifts/${id}/assign`, { employeeIds });
    return response.data?.data ?? response.data;
  },

  /** PUT /shifts/:id */
  updateShift: async (id, payload) => {
    const response = await api.put(`/shifts/${id}`, payload);
    return response.data?.data ?? response.data;
  },

  /** DELETE /shifts/:id */
  deleteShift: async (id) => {
    const response = await api.delete(`/shifts/${id}`);
    return response.data?.data ?? response.data;
  },
};

export default shiftService;
