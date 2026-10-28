import api from './axiosInstance';
import { downloadFile } from '@utils/downloadFile';

const exportService = {
  /**
   * GET /export/employees/csv
   * Triggers a browser download of the CSV file.
   */
  exportEmployeesCSV: async (params = {}) => {
    const response = await api.get('/export/employees/csv', {
      params,
      responseType: 'blob',
    });
    downloadFile(response.data, 'employees.csv', 'text/csv');
  },

  /**
   * GET /export/employees/pdf
   * Triggers a browser download of the PDF file.
   */
  exportEmployeesPDF: async (params = {}) => {
    const response = await api.get('/export/employees/pdf', {
      params,
      responseType: 'blob',
    });
    downloadFile(response.data, 'employees.pdf', 'application/pdf');
  },
};

export default exportService;
