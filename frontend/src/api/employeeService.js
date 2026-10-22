import api from './axiosInstance';

const employeeService = {
  /**
   * GET /employees?page=1&limit=10&search=&department=
   * @returns {{ data: Employee[], total, page, totalPages }}
   */
  getEmployees: async (params = {}) => {
    const { data } = await api.get('/employees', { params });
    return data;
  },

  /**
   * GET /employees/:id
   * @returns {Employee}
   */
  getEmployee: async (id) => {
    const { data } = await api.get(`/employees/${id}`);
    return data;
  },

  /**
   * POST /employees
   * @param {Partial<Employee>} payload
   * @returns {Employee}
   */
  createEmployee: async (payload) => {
    const { data } = await api.post('/employees', payload);
    return data;
  },

  /**
   * PUT /employees/:id
   * @param {string|number} id
   * @param {Partial<Employee>} payload
   * @returns {Employee}
   */
  updateEmployee: async (id, payload) => {
    const { data } = await api.put(`/employees/${id}`, payload);
    return data;
  },

  /**
   * DELETE /employees/:id
   */
  deleteEmployee: async (id) => {
    await api.delete(`/employees/${id}`);
  },
};

export default employeeService;
