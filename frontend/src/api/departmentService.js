import api from './axiosInstance';

const departmentService = {
  /** GET /departments */
  getDepartments: async (params = {}) => {
    const response = await api.get('/departments', { params });
    return response.data?.data ?? response.data;
  },

  /** GET /departments/:id */
  getDepartment: async (id) => {
    const response = await api.get(`/departments/${id}`);
    return response.data?.data ?? response.data;
  },

  /** POST /departments */
  createDepartment: async (payload) => {
    const response = await api.post('/departments', payload);
    return response.data?.data ?? response.data;
  },

  /** PUT /departments/:id */
  updateDepartment: async (id, payload) => {
    const response = await api.put(`/departments/${id}`, payload);
    return response.data?.data ?? response.data;
  },

  /** DELETE /departments/:id */
  deleteDepartment: async (id) => {
    const response = await api.delete(`/departments/${id}`);
    return response.data?.data ?? response.data;
  },
};

export default departmentService;
