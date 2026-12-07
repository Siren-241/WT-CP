import api from './axiosInstance';

const calendarService = {
  /** GET /calendar/holidays?year=YYYY&month=M */
  getHolidays: async (year, month) => {
    const response = await api.get('/calendar/holidays', {
      params: { year, month },
    });
    return response.data?.data ?? response.data;
  },

  /** POST /calendar/holidays */
  createHoliday: async (payload) => {
    const response = await api.post('/calendar/holidays', payload);
    return response.data?.data ?? response.data;
  },
};

export default calendarService;
