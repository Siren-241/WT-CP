import api from './axiosInstance';

const settingsService = {
  /**
   * GET /settings
   * @returns {Object} System settings
   */
  getSettings: async () => {
    const response = await api.get('/settings');
    return response.data?.data ?? response.data;
  },

  /**
   * PUT /settings
   * @param {Object} payload
   * @returns {Object} Updated system settings
   */
  updateSettings: async (payload) => {
    const response = await api.put('/settings', payload);
    return response.data?.data ?? response.data;
  },
};

export default settingsService;
