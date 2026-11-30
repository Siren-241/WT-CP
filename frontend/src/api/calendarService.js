import api from './axiosInstance';

const calendarService = {
  getHolidays: async () => {
    const response = await api.get('/calendar/holidays');
    return response.data?.data ?? [];
  },

  createHoliday: async (payload) => {
    const response = await api.post('/calendar/holidays', payload);
    return response.data?.data ?? response.data;
  },
};

export default calendarService;
