import api from './axiosInstance';

const attendanceService = {
  /** GET /attendance/live-status */
  getLiveStatus: async () => {
    const response = await api.get('/attendance/live-status');
    return response.data?.data ?? response.data;
  },

  /**
   * GET /attendance/recent
   * @returns {Array} List of recent attendance check-in sessions
   */
  getRecentAttendance: async () => {
    const response = await api.get('/attendance/recent');
    return response.data?.data ?? response.data;
  },

  /** GET /attendance/records with database-side filters, sorting, and pagination */
  getRecords: async (params = {}) => {
    const response = await api.get('/attendance/records', { params });
    return {
      data: response.data?.data ?? [],
      flaggedCount: response.data?.flaggedCount ?? 0,
      pagination: response.data?.pagination ?? {
        totalRecords: 0,
        currentPage: 1,
        totalPages: 0,
      },
    };
  },

  /** Download all matching records, regardless of the visible JSON page. */
  exportRecordsCsv: async (params = {}) => {
    const response = await api.get('/attendance/records', {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
      headers: { Accept: 'text/csv' },
    });
    return response.data;
  },

  /** GET /attendance/leaves */
  getLeaves: async (params = {}) => {
    const response = await api.get('/attendance/leaves', { params });
    return {
      data: response.data?.data ?? [],
      pagination: response.data?.pagination ?? {
        totalRecords: 0,
        currentPage: 1,
        totalPages: 0,
      },
    };
  },

  /** POST /attendance/leaves */
  createLeave: async (payload) => {
    const response = await api.post('/attendance/leaves', payload);
    return response.data?.data ?? response.data;
  },

  /** PATCH /attendance/leaves/:leaveId/review */
  reviewLeave: async (leaveId, payload) => {
    const response = await api.patch(`/attendance/leaves/${encodeURIComponent(leaveId)}/review`, payload);
    return response.data?.data ?? response.data;
  },

  /** DELETE /attendance/leaves/:leaveId */
  deleteLeave: async (leaveId) => {
    const response = await api.delete(`/attendance/leaves/${encodeURIComponent(leaveId)}`);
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
