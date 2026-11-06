import api from './axiosInstance';

const employeeService = {
  /**
   * GET /employees?page=1&limit=10&search=&department=
   * @returns {{ data: Employee[], total, page, totalPages }}
   */
  getEmployees: async (params = {}) => {
    const response = await api.get('/employees', { params });
    const payload = response.data?.data ?? response.data;
    const pagination = response.data?.meta?.pagination;
    return {
      data: Array.isArray(payload) ? payload : [],
      total: pagination?.totalRecords ?? (Array.isArray(payload) ? payload.length : 0),
      page: pagination?.currentPage ?? 1,
      totalPages: pagination?.totalPages ?? 1,
    };
  },

  /**
   * GET /employees/:id
   * @returns {Employee}
   */
  getEmployee: async (id) => {
    const response = await api.get(`/employees/${id}`);
    return response.data?.data ?? response.data;
  },

  /**
   * POST /employees
   * @param {Partial<Employee>} payload
   * @returns {Employee}
   */
  createEmployee: async (payload) => {
    const response = await api.post('/employees', payload);
    return response.data?.data ?? response.data;
  },

  /**
   * PUT /employees/:id
   * @param {string|number} id
   * @param {Partial<Employee>} payload
   * @returns {Employee}
   */
  updateEmployee: async (id, payload) => {
    const response = await api.put(`/employees/${id}`, payload);
    return response.data?.data ?? response.data;
  },

  /**
   * DELETE /employees/:id
   */
  deleteEmployee: async (id) => {
    const response = await api.delete(`/employees/${id}`);
    return response.data?.data ?? response.data;
  },
};

export default employeeService;
