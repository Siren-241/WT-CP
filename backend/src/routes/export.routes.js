import { Router } from "express";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";
import { query } from "../db/index.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.use(verifyJWT);
router.use(authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER));

/**
 * @route   GET /api/v1/export/employees/csv
 * @desc    Export employees list to CSV format
 */
router.get(
  "/employees/csv",
  asyncHandler(async (req, res) => {
    const result = await query(`
      SELECT 
        e.employee_code,
        e.first_name,
        e.last_name,
        e.email,
        e.phone,
        e.role,
        e.department_code,
        d.name as department_name,
        s.shift_name,
        e.base_salary,
        e.salary_type,
        e.is_active,
        e.created_at
      FROM employees e
      LEFT JOIN departments d ON e.department_code = d.department_code
      LEFT JOIN shifts s ON e.shift_id = s.id
      ORDER BY e.created_at DESC
    `);

    const headers = [
      "Employee Code",
      "First Name",
      "Last Name",
      "Email",
      "Phone",
      "Role",
      "Department",
      "Shift",
      "Base Salary",
      "Salary Type",
      "Status",
      "Created At",
    ];

function escapeCsvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

    const rows = result.rows.map((row) => [
      escapeCsvCell(row.employee_code || ""),
      escapeCsvCell(row.first_name || ""),
      escapeCsvCell(row.last_name || ""),
      escapeCsvCell(row.email || ""),
      escapeCsvCell(row.phone || ""),
      escapeCsvCell(row.role || ""),
      escapeCsvCell(row.department_name || row.department_code || ""),
      escapeCsvCell(row.shift_name || ""),
      escapeCsvCell(row.base_salary ?? ""),
      escapeCsvCell(row.salary_type || ""),
      escapeCsvCell(row.is_active ? "Active" : "Inactive"),
      escapeCsvCell(row.created_at ? new Date(row.created_at).toISOString() : ""),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="employees.csv"');
    return res.status(200).send(csvContent);
  })
);

/**
 * @route   GET /api/v1/export/employees/pdf
 * @desc    Export employees list to simple formatted text/pdf stream
 */
router.get(
  "/employees/pdf",
  asyncHandler(async (req, res) => {
    const result = await query(`
      SELECT 
        e.employee_code,
        e.first_name,
        e.last_name,
        e.email,
        e.role,
        d.name as department_name,
        s.shift_name,
        e.is_active
      FROM employees e
      LEFT JOIN departments d ON e.department_code = d.department_code
      LEFT JOIN shifts s ON e.shift_id = s.id
      ORDER BY e.created_at DESC
    `);

    let content = `========================================================\n`;
    content += `         FACTORY ATTENDANCE SYSTEM - EMPLOYEE REPORT    \n`;
    content += `         Generated: ${new Date().toLocaleString()}      \n`;
    content += `========================================================\n\n`;

    result.rows.forEach((r, idx) => {
      content += `${idx + 1}. [${r.employee_code}] ${r.first_name} ${r.last_name}\n`;
      content += `   Email: ${r.email || "N/A"} | Role: ${r.role} | Status: ${r.is_active ? "Active" : "Inactive"}\n`;
      content += `   Department: ${r.department_name || "N/A"} | Shift: ${r.shift_name || "N/A"}\n\n`;
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="employees.pdf"');
    return res.status(200).send(Buffer.from(content, "utf-8"));
  })
);

export default router;
