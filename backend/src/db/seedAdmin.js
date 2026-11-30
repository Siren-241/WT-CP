import "dotenv/config";
import connectDB, { query } from "./index.js";
import { EmployeeModel } from "../models/employee.model.js";

const requiredVariables = [
  "BOOTSTRAP_ADMIN_EMPLOYEE_CODE",
  "BOOTSTRAP_ADMIN_FIRST_NAME",
  "BOOTSTRAP_ADMIN_LAST_NAME",
  "BOOTSTRAP_ADMIN_EMAIL",
  "BOOTSTRAP_ADMIN_PASSWORD",
];

async function seedAdmin() {
  const missing = requiredVariables.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing bootstrap environment variables: ${missing.join(", ")}`);
  }
  if (process.env.BOOTSTRAP_ADMIN_PASSWORD.length < 12) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters long");
  }

  await connectDB();
  const existingAdmin = await query(
    "SELECT employee_code FROM employees WHERE role = 'SUPER_ADMIN' LIMIT 1"
  );
  if (existingAdmin.rowCount > 0) {
    throw new Error(
      `A SUPER_ADMIN account already exists (${existingAdmin.rows[0].employee_code}); bootstrap was not applied`
    );
  }

  const departmentCode = process.env.BOOTSTRAP_ADMIN_DEPARTMENT_CODE
    ? process.env.BOOTSTRAP_ADMIN_DEPARTMENT_CODE.trim()
    : (await query("SELECT department_code FROM departments ORDER BY department_code LIMIT 1"))
        .rows[0]?.department_code;
  const shiftId = process.env.BOOTSTRAP_ADMIN_SHIFT_ID
    ? process.env.BOOTSTRAP_ADMIN_SHIFT_ID.trim()
    : (await query("SELECT id FROM shifts ORDER BY shift_name LIMIT 1")).rows[0]?.id;

  if (!departmentCode || !shiftId) {
    throw new Error("Seed master departments and shifts before bootstrapping the administrator");
  }

  const admin = await EmployeeModel.create({
    employeeCode: process.env.BOOTSTRAP_ADMIN_EMPLOYEE_CODE.trim(),
    firstName: process.env.BOOTSTRAP_ADMIN_FIRST_NAME.trim(),
    lastName: process.env.BOOTSTRAP_ADMIN_LAST_NAME.trim(),
    email: process.env.BOOTSTRAP_ADMIN_EMAIL.trim(),
    role: "SUPER_ADMIN",
    departmentCode,
    shiftId,
    baseSalary: 0,
    salaryType: "MONTHLY",
    password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
  });

  console.log(`Created initial administrator account: ${admin.employee_code}`);
}

seedAdmin().catch((error) => {
  console.error("Administrator bootstrap failed:", error.message);
  process.exitCode = 1;
});
