import api from './axiosInstance';

function buildGeneratedSundays(year, month) {
  const sundays = [];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let day = 1; day <= lastDay; day += 1) {
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCDay() === 0) {
      const iso = d.toISOString().slice(0, 10);
      sundays.push({
        id: `sunday-${iso}`,
        holidayDate: iso,
        description: 'Sunday',
        type: 'SUNDAY',
        source: 'Calendar',
      });
    }
  }
  return sundays;
}

const calendarService = {
  async getHolidays(year, month) {
    try {
      const response = await api.get('/calendar/holidays', {
        params: { year, month },
      });
      const list = response.data?.data ?? response.data;
      return {
        restricted: false,
        data: Array.isArray(list) ? list : [],
      };
    } catch (error) {
      if (error?.response?.status === 403) {
        return {
          restricted: true,
          data: buildGeneratedSundays(year, month),
        };
      }
      throw error;
    }
  },
};

export default calendarService;
