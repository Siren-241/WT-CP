import api from './axiosInstance';

const departmentService = {
  /** GET /departments */
  getDepartments: async (params = {}) => {
    const { data } = await api.get('/departments', { params });
    return data;
  },

  /** GET /departments/:id */
  getDepartment: async (id) => {
    const { data } = await api.get(`/departments/${id}`);
    return data;
  },

  /** POST /departments */
  createDepartment: async (payload) => {
    const { data } = await api.post('/departments', payload);
    return data;
  },

  /** PUT /departments/:id */
  updateDepartment: async (id, payload) => {
    const { data } = await api.put(`/departments/${id}`, payload);
    return data;
  },

  /** DELETE /departments/:id */
  deleteDepartment: async (id) => {
    await api.delete(`/departments/${id}`);
  },
};

export default departmentService;
