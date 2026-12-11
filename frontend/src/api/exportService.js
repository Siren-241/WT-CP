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

  /**
   * GET /payroll/summary?format=xlsx
   * Triggers a browser download of the multi-sheet monthly Excel workbook.
   */
  exportMonthlySummaryXlsx: async ({ month, year, departmentCode } = {}) => {
    const params = { month, year, format: 'xlsx' };
    if (departmentCode) params.departmentCode = departmentCode;
    const response = await api.get('/payroll/summary', {
      params,
      responseType: 'blob',
      headers: {
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });
    const pad = (n) => String(n).padStart(2, '0');
    const fileName = `payroll-summary-${year}-${pad(month)}.xlsx`;
    downloadFile(
      response.data,
      fileName,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    return fileName;
  },
};

export default exportService;
