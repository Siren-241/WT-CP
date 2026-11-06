import api from './axiosInstance';

const attendanceService = {
  /**
   * GET /attendance/recent
   * @returns {Array} List of recent attendance check-in sessions
   */
  getRecentAttendance: async () => {
    const response = await api.get('/attendance/recent');
    return response.data?.data ?? response.data;
  },

  /**
   * POST /attendance/verify-face
   * @param {FormData} formData
   */
  verifyFace: async (formData) => {
    const response = await api.post('/attendance/verify-face', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data?.data ?? response.data;
  },

  /**
   * POST /attendance/ping
   * @param {Object} payload
   */
  recordPing: async (payload) => {
    const response = await api.post('/attendance/ping', payload);
    return response.data?.data ?? response.data;
  },

  /**
   * POST /attendance/check-out
   * @param {{ sessionId: string }} payload
   */
  checkOut: async (payload) => {
    const response = await api.post('/attendance/check-out', payload);
    return response.data?.data ?? response.data;
  },

  /**
   * POST /attendance/manual
   * @param {Object} payload { employeeCode, date, checkInTime, checkOutTime, status, source }
   */
  recordManual: async (payload) => {
    const response = await api.post('/attendance/manual', payload);
    return response.data?.data ?? response.data;
  },

  /**
   * PUT /attendance/:sessionId
   * @param {string} sessionId
   * @param {Object} payload { status, checkInTime, checkOutTime }
   */
  updateSession: async (sessionId, payload) => {
    const response = await api.put(`/attendance/${sessionId}`, payload);
    return response.data?.data ?? response.data;
  },
};

export default attendanceService;
