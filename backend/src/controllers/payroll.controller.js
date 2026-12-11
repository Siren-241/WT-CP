import ExcelJS from "exceljs";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { query } from "../db/index.js";
import {
  calculateEmployeeMonthlyPayroll,
  OVERTIME_RATE_MULTIPLIER,
  STANDARD_MONTHLY_WORK_DAYS,
} from "../utils/payroll.js";

function parseMonthYear(monthRaw, yearRaw) {
  const now = new Date();
  const yearText = yearRaw === undefined ? String(now.getFullYear()) : String(yearRaw).trim();
  const monthText = monthRaw === undefined ? String(now.getMonth() + 1) : String(monthRaw).trim();

  const year = Number(yearText);
  const month = Number(monthText);

  if (!/^\d{4}$/.test(yearText) || year < 2000 || year > 2100) {
    throw new ApiError(400, "year must be a four-digit year between 2000 and 2100");
  }
  if (!/^\d{1,2}$/.test(monthText) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new ApiError(400, "month must be an integer between 1 and 12");
  }

  const pad = (n) => String(n).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    year,
    month,
    monthStart: `${year}-${pad(month)}-01`,
    monthEnd: `${year}-${pad(month)}-${pad(lastDay)}`,
  };
}

async function buildPayrollExcelBuffer({ summaries, leaves, employeesByCode, year, month }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Factory Attendance & Payroll System";
  workbook.created = new Date();

  const periodLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  // ── Sheet 1: Summarized Attendance & Payroll ────────────────────────────────────────────
  const summarySheet = workbook.addWorksheet("Payroll Summary", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  summarySheet.mergeCells("A1:R1");
  const titleCell = summarySheet.getCell("A1");
  titleCell.value = `Factory Smart Attendance - Monthly Payroll & Attendance Summary (${periodLabel})`;
  titleCell.font = { size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F4C5C" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  summarySheet.getRow(1).height = 28;

  summarySheet.mergeCells("A2:R2");
  const subtitleCell = summarySheet.getCell("A2");
  subtitleCell.value = `Standard Working Days: ${STANDARD_MONTHLY_WORK_DAYS} | Overtime Multiplier: ${OVERTIME_RATE_MULTIPLIER}x | Generated: ${new Date().toISOString()}`;
  subtitleCell.font = { size: 10, italic: true, color: { argb: "FF475569" } };
  subtitleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  summarySheet.getRow(2).height = 20;

  const columns = [
    { header: "Employee Code", key: "employeeCode", width: 15 },
    { header: "Employee Name", key: "employeeName", width: 22 },
    { header: "Department", key: "departmentName", width: 20 },
    { header: "Shift", key: "shiftName", width: 18 },
    { header: "Pay Type", key: "salaryType", width: 11 },
    { header: "Base Rate", key: "baseSalary", width: 14, numFmt: "#,##0.00" },
    { header: "Present", key: "presentDays", width: 10, numFmt: "0" },
    { header: "Half Days", key: "halfDays", width: 11, numFmt: "0" },
    { header: "Absent", key: "absentDays", width: 10, numFmt: "0" },
    { header: "Paid Leaves", key: "paidLeaveDays", width: 12, numFmt: "0" },
    { header: "Unpaid Leaves", key: "unpaidLeaveDays", width: 13, numFmt: "0" },
    { header: "Regular Hrs", key: "regularHours", width: 12, numFmt: "0.00" },
    { header: "OT Hrs", key: "overtimeHours", width: 11, numFmt: "0.00" },
    { header: "Regular Pay", key: "regularPay", width: 14, numFmt: "#,##0.00" },
    { header: "OT Pay", key: "overtimePay", width: 13, numFmt: "#,##0.00" },
    { header: "Gross Pay", key: "grossEarnings", width: 14, numFmt: "#,##0.00" },
    { header: "Deductions", key: "totalDeductions", width: 14, numFmt: "#,##0.00" },
    { header: "Est. Net Pay", key: "estimatedNetPay", width: 15, numFmt: "#,##0.00" },
  ];

  const headerRow = summarySheet.getRow(3);
  headerRow.values = columns.map((c) => c.header);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 24;

  columns.forEach((col, i) => {
    const sheetCol = summarySheet.getColumn(i + 1);
    sheetCol.width = col.width;
    if (col.numFmt) {
      sheetCol.numFmt = col.numFmt;
    }
  });

  summaries.forEach((s) => {
    const row = summarySheet.addRow([
      s.employeeCode,
      s.employeeName,
      s.departmentName || s.departmentCode || "-",
      s.shiftName || "-",
      s.salaryType,
      s.baseSalary,
      s.presentDays,
      s.halfDays,
      s.absentDays,
      s.paidLeaveDays,
      s.unpaidLeaveDays,
      s.regularHours,
      s.overtimeHours,
      s.regularPay,
      s.overtimePay,
      s.grossEarnings,
      s.totalDeductions,
      s.estimatedNetPay,
    ]);
    row.alignment = { vertical: "middle" };
  });

  // Totals footer row
  const totals = summaries.reduce(
    (acc, s) => {
      acc.presentDays += s.presentDays;
      acc.halfDays += s.halfDays;
      acc.absentDays += s.absentDays;
      acc.paidLeaveDays += s.paidLeaveDays;
      acc.unpaidLeaveDays += s.unpaidLeaveDays;
      acc.regularHours += s.regularHours;
      acc.overtimeHours += s.overtimeHours;
      acc.regularPay += s.regularPay;
      acc.overtimePay += s.overtimePay;
      acc.grossEarnings += s.grossEarnings;
      acc.totalDeductions += s.totalDeductions;
      acc.estimatedNetPay += s.estimatedNetPay;
      return acc;
    },
    {
      presentDays: 0,
      halfDays: 0,
      absentDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      regularHours: 0,
      overtimeHours: 0,
      regularPay: 0,
      overtimePay: 0,
      grossEarnings: 0,
      totalDeductions: 0,
      estimatedNetPay: 0,
    }
  );

  const totalRow = summarySheet.addRow([
    "TOTAL",
    `${summaries.length} Employees`,
    "",
    "",
    "",
    null,
    totals.presentDays,
    totals.halfDays,
    totals.absentDays,
    totals.paidLeaveDays,
    totals.unpaidLeaveDays,
    totals.regularHours,
    totals.overtimeHours,
    totals.regularPay,
    totals.overtimePay,
    totals.grossEarnings,
    totals.totalDeductions,
    totals.estimatedNetPay,
  ]);
  totalRow.font = { bold: true };
  totalRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };

  // ── Sheet 2: Leave Requests Detail ─────────────────────────────────────────────────────
  const leavesSheet = workbook.addWorksheet("Leaves Detail", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const leaveCols = [
    { header: "Employee Code", width: 15 },
    { header: "Employee Name", width: 22 },
    { header: "Department", width: 18 },
    { header: "Leave Type", width: 13 },
    { header: "Start Date", width: 13 },
    { header: "End Date", width: 13 },
    { header: "Status", width: 13 },
    { header: "Reason", width: 28 },
    { header: "Reviewed By", width: 15 },
    { header: "HR Decision Note", width: 28 },
  ];
  const lHeader = leavesSheet.getRow(1);
  lHeader.values = leaveCols.map((c) => c.header);
  lHeader.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  lHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F4C5C" } };
  lHeader.height = 24;
  leaveCols.forEach((c, i) => {
    leavesSheet.getColumn(i + 1).width = c.width;
  });

  leaves.forEach((l) => {
    const emp = employeesByCode.get(l.employee_code);
    leavesSheet.addRow([
      l.employee_code,
      emp ? [emp.first_name, emp.last_name].filter(Boolean).join(" ") : l.employee_code,
      emp?.department_name || emp?.department_code || "-",
      l.leave_type,
      l.start_date,
      l.end_date,
      l.status,
      l.reason || "-",
      l.reviewed_by || "-",
      l.review_note || "-",
    ]);
  });

  return await workbook.xlsx.writeBuffer();
}

/**
 * @route   GET /api/v1/payroll/summary
 * @desc    Compute monthly salary summary with leaves & overtime (JSON) or summarized workbook (xlsx)
 * @access  Private (Self-scoped for EMPLOYEE/SUPERVISOR; full/filtered + XLSX export for HR/Admin)
 */
export const getPayrollSummary = asyncHandler(async (req, res) => {
  const { year, month, monthStart, monthEnd } = parseMonthYear(req.query.month, req.query.year);
  const { employeeCode, departmentCode } = req.query;

  const acceptsXlsx = String(req.headers.accept || "")
    .toLowerCase()
    .includes("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const format = String(req.query.format || "").toLowerCase();
  if (format && !["json", "xlsx"].includes(format)) {
    throw new ApiError(400, "format must be either json or xlsx");
  }
  const wantsXlsx = format === "xlsx" || (!format && acceptsXlsx);

  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);
  if (!isAdminOrHr) {
    if (wantsXlsx) {
      throw new ApiError(403, "Only HR or Admin users can export multi-employee payroll workbooks");
    }
    if (employeeCode && String(employeeCode).trim() !== req.employee.employee_code) {
      throw new ApiError(403, "You can only view your own salary summary");
    }
  }

  const empFilters = [];
  const empValues = [];
  if (!isAdminOrHr) {
    empValues.push(req.employee.employee_code);
    empFilters.push(`e.employee_code = $${empValues.length}`);
  } else {
    if (employeeCode) {
      empValues.push(String(employeeCode).trim());
      empFilters.push(`e.employee_code = $${empValues.length}`);
    }
    if (departmentCode) {
      empValues.push(String(departmentCode).trim());
      empFilters.push(`e.department_code = $${empValues.length}`);
    }
  }

  const empWhere = empFilters.length ? `WHERE ${empFilters.join(" AND ")}` : "";
  const empResult = await query(
    `SELECT e.employee_code,
            e.first_name,
            e.last_name,
            e.department_code,
            d.name AS department_name,
            e.shift_id,
            s.shift_name,
            s.scheduled_duration_minutes,
            s.ot_limit_buffer_minutes,
            e.base_salary,
            e.salary_type,
            e.is_active
     FROM employees e
     LEFT JOIN departments d ON e.department_code = d.department_code
     LEFT JOIN shifts s ON e.shift_id = s.id
     ${empWhere}
     ORDER BY e.employee_code ASC`,
    empValues
  );

  const employees = empResult.rows;
  if (employees.length === 0) {
    if (wantsXlsx) {
      const buffer = await buildPayrollExcelBuffer({
        summaries: [],
        leaves: [],
        employeesByCode: new Map(),
        year,
        month,
      });
      const pad = (n) => String(n).padStart(2, "0");
      res
        .status(200)
        .setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        .setHeader("Content-Disposition", `attachment; filename="payroll-summary-${year}-${pad(month)}.xlsx"`)
        .send(Buffer.from(buffer));
      return;
    }

    return res.status(200).json(
      new ApiResponse(200, { year, month, monthStart, monthEnd, summaries: [] }, "No employees matched")
    );
  }

  const empCodes = employees.map((e) => e.employee_code);
  const [attResult, leaveResult] = await Promise.all([
    query(
      `SELECT employee_code,
              TO_CHAR(attendance_date, 'YYYY-MM-DD') AS attendance_date,
              total_regular_minutes,
              total_overtime_minutes,
              status
       FROM attendance_sessions
       WHERE employee_code = ANY($1::varchar[])
         AND attendance_date BETWEEN $2::date AND $3::date`,
      [empCodes, monthStart, monthEnd]
    ),
    query(
      `SELECT id,
              employee_code,
              TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              leave_type,
              status,
              reason,
              reviewed_by,
              review_note
       FROM employee_leaves
       WHERE employee_code = ANY($1::varchar[])
         AND end_date >= $2::date
         AND start_date <= $3::date
       ORDER BY start_date ASC`,
      [empCodes, monthStart, monthEnd]
    ),
  ]);

  const recordsByEmp = new Map();
  for (const r of attResult.rows) {
    if (!recordsByEmp.has(r.employee_code)) recordsByEmp.set(r.employee_code, []);
    recordsByEmp.get(r.employee_code).push(r);
  }

  const leavesByEmp = new Map();
  for (const l of leaveResult.rows) {
    if (!leavesByEmp.has(l.employee_code)) leavesByEmp.set(l.employee_code, []);
    leavesByEmp.get(l.employee_code).push(l);
  }

  const employeesByCode = new Map(employees.map((e) => [e.employee_code, e]));
  const summaries = employees.map((emp) =>
    calculateEmployeeMonthlyPayroll({
      employee: emp,
      shift: {
        shift_name: emp.shift_name,
        scheduled_duration_minutes: emp.scheduled_duration_minutes,
        ot_limit_buffer_minutes: emp.ot_limit_buffer_minutes,
      },
      records: recordsByEmp.get(emp.employee_code) || [],
      leaves: leavesByEmp.get(emp.employee_code) || [],
      year,
      month,
    })
  );

  if (wantsXlsx) {
    const buffer = await buildPayrollExcelBuffer({
      summaries,
      leaves: leaveResult.rows,
      employeesByCode,
      year,
      month,
    });
    const pad = (n) => String(n).padStart(2, "0");
    res
      .status(200)
      .setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .setHeader("Content-Disposition", `attachment; filename="payroll-summary-${year}-${pad(month)}.xlsx"`)
      .send(Buffer.from(buffer));
    return;
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        year,
        month,
        monthStart,
        monthEnd,
        summary: !isAdminOrHr || employeeCode ? summaries[0] : null,
        summaries,
      },
      "Monthly payroll summary calculated successfully"
    )
  );
});
