import api from './axiosInstance';

const shiftService = {
  /** GET /shifts?page=&department=&startDate=&endDate= */
  getShifts: async (params = {}) => {
    const { data } = await api.get('/shifts', { params });
    return data;
  },

  /** GET /shifts/:id */
  getShift: async (id) => {
    const { data } = await api.get(`/shifts/${id}`);
    return data;
  },

  /** POST /shifts */
  createShift: async (payload) => {
    const { data } = await api.post('/shifts', payload);
    return data;
  },

  /** POST /shifts/:id/assign  — assign employees to a shift */
  assignShift: async (id, employeeIds) => {
    const { data } = await api.post(`/shifts/${id}/assign`, { employeeIds });
    return data;
  },

  /** PUT /shifts/:id */
  updateShift: async (id, payload) => {
    const { data } = await api.put(`/shifts/${id}`, payload);
    return data;
  },

  /** DELETE /shifts/:id */
  deleteShift: async (id) => {
    await api.delete(`/shifts/${id}`);
  },
};

export default shiftService;
