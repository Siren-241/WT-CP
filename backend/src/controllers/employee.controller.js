import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { EmployeeModel } from "../models/employee.model.js";
import { query } from "../db/index.js";
import { extractBiometricVector, vectorToPgString } from "../utils/biometrics.js";

/**
 * Format employee database record to API Contract response shape.
 * @param {Object} emp
 * @returns {Object}
 */
const formatEmployeeListItem = (emp) => ({
  id: emp.employee_code,
  employeeCode: emp.employee_code,
  employee_code: emp.employee_code,
  firstName: emp.first_name,
  lastName: emp.last_name,
  name: [emp.first_name, emp.last_name].filter(Boolean).join(" "),
  email: emp.email,
  phone: emp.phone,
  role: emp.role,
  departmentCode: emp.department_code,
  department_code: emp.department_code,
  departmentName: emp.department_name,
  shiftId: emp.shift_id,
  shift_id: emp.shift_id,
  shiftName: emp.shift_name,
  baseSalary: emp.base_salary !== null ? Number(emp.base_salary) : 0,
  base_salary: emp.base_salary !== null ? Number(emp.base_salary) : 0,
  salaryType: emp.salary_type,
  salary_type: emp.salary_type,
  isActive: emp.is_active,
  status: emp.is_active ? "ACTIVE" : "INACTIVE",
  hasBiometricData: emp.has_biometric_data ?? false,
});

/**
 * Format detailed employee profile to API Contract response shape.
 * @param {Object} emp
 * @returns {Object}
 */
const formatEmployeeProfile = (emp) => ({
  employeeCode: emp.employee_code,
  firstName: emp.first_name,
  lastName: emp.last_name,
  email: emp.email,
  phone: emp.phone,
  role: emp.role,
  departmentCode: emp.department_code,
  shiftId: emp.shift_id,
  baseSalary: emp.base_salary,
  salaryType: emp.salary_type,
  isActive: emp.is_active,
  hasBiometricData: emp.has_biometric_data ?? false,
});

/**
 * @route   POST /api/v1/employees
 * @desc    Create a new employee record
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const createEmployee = asyncHandler(async (req, res) => {
  const {
    employeeCode,
    firstName,
    lastName,
    email,
    phone,
    role = "EMPLOYEE",
    departmentCode,
    shiftId,
    baseSalary = 0.0,
    salaryType = "MONTHLY",
    password,
  } = req.body;

  // Validation
  if (!employeeCode || !employeeCode.trim()) {
    throw new ApiError(400, "employeeCode is required");
  }
  if (!firstName || !firstName.trim()) {
    throw new ApiError(400, "firstName is required");
  }
  if (!lastName || !lastName.trim()) {
    throw new ApiError(400, "lastName is required");
  }
  const effectivePassword = password && password.length >= 6 ? password : "SecurePassword123!";

  // Check if employeeCode already exists
  const cleanCode = employeeCode.trim();
  const existingEmployee = await EmployeeModel.findByEmployeeCode(cleanCode);
  if (existingEmployee) {
    throw new ApiError(409, `Employee with code '${cleanCode}' already exists`);
  }

  // Check if email already exists
  if (email && email.trim()) {
    const existingEmail = await EmployeeModel.findByEmail(email.trim());
    if (existingEmail) {
      throw new ApiError(409, `Employee with email '${email}' already exists`);
    }
  }

  // Validate or resolve departmentCode
  let validDeptCode = departmentCode ? departmentCode.trim().toUpperCase() : null;
  const escapedDeptLike = validDeptCode ? `%${validDeptCode.replace(/[\\%_]/g, "\\$&")}%` : null;
  const deptCheck = validDeptCode
    ? await query(
        "SELECT department_code FROM departments WHERE UPPER(department_code) = $1 OR UPPER(name) LIKE $2 ESCAPE '\\' LIMIT 1",
        [validDeptCode, escapedDeptLike]
      )
    : { rows: [] };
  if (deptCheck.rows.length > 0) {
    validDeptCode = deptCheck.rows[0].department_code;
  } else {
    const defaultDept = await query("SELECT department_code FROM departments LIMIT 1");
    if (defaultDept.rows.length > 0) {
      validDeptCode = defaultDept.rows[0].department_code;
    } else {
      throw new ApiError(400, "No departments exist in system");
    }
  }

  // Validate or resolve shiftId
  let validShiftId = shiftId;
  const escapedShiftLike = shiftId
    ? `%${String(shiftId).trim().toUpperCase().replace(/[\\%_]/g, "\\$&")}%`
    : null;
  const shiftCheck = shiftId
    ? await query(
        "SELECT id FROM shifts WHERE id::text = $1 OR UPPER(shift_name) LIKE $2 ESCAPE '\\' LIMIT 1",
        [String(shiftId).trim(), escapedShiftLike]
      )
    : { rows: [] };
  if (shiftCheck.rows.length > 0) {
    validShiftId = shiftCheck.rows[0].id;
  } else {
    const defaultShift = await query("SELECT id FROM shifts LIMIT 1");
    if (defaultShift.rows.length > 0) {
      validShiftId = defaultShift.rows[0].id;
    } else {
      throw new ApiError(400, "No shifts exist in system");
    }
  }

  // Strictly enforce role creation permissions:
  // - Only SUPER_ADMIN can assign HR_MANAGER / SUPER_ADMIN / SUPERVISOR roles (via exact enum).
  // - HR_MANAGER adding an employee (even in an HR department) ALWAYS creates an EMPLOYEE.
  const ALLOWED_ROLES = ["SUPER_ADMIN", "HR_MANAGER", "SUPERVISOR", "EMPLOYEE"];
  const requesterRole = req.employee?.role;
  const upperRole = String(role || "").trim().toUpperCase();
  const normalizedRole =
    requesterRole === "SUPER_ADMIN" && ALLOWED_ROLES.includes(upperRole)
      ? upperRole
      : "EMPLOYEE";

  // Normalize salaryType to valid salary_type_enum
  const ALLOWED_SALARY_TYPES = ["MONTHLY", "HOURLY"];
  const upperSalaryType = String(salaryType || "MONTHLY").toUpperCase();
  const normalizedSalaryType = ALLOWED_SALARY_TYPES.includes(upperSalaryType)
    ? upperSalaryType
    : "MONTHLY";

  // Create new employee (reusing EmployeeModel.create which handles password hashing)
  const createdEmployee = await EmployeeModel.create({
    employeeCode: cleanCode,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email?.trim() || null,
    phone: phone?.trim() || null,
    role: normalizedRole,
    departmentCode: validDeptCode,
    shiftId: validShiftId,
    baseSalary: Number(baseSalary) || 0.0,
    salaryType: normalizedSalaryType,
    password: effectivePassword,
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        employeeCode: createdEmployee.employee_code,
        firstName: createdEmployee.first_name,
        lastName: createdEmployee.last_name,
        role: createdEmployee.role,
        departmentCode: createdEmployee.department_code,
      },
      "Employee created successfully"
    )
  );
});

/**
 * @route   GET /api/v1/employees
 * @desc    Retrieve paginated list of employees with optional filtering
 * @access  Private (All authenticated users)
 */
export const getAllEmployees = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
  const { departmentCode } = req.query;

  // Parse boolean filters
  let isActive;
  if (req.query.isActive !== undefined) {
    isActive = req.query.isActive === "true";
  }

  let hardwareAssigned;
  if (req.query.hardwareAssigned !== undefined) {
    hardwareAssigned = req.query.hardwareAssigned === "true";
  }

  const { employees, totalRecords, currentPage, totalPages } = await EmployeeModel.findAll({
    page,
    limit,
    departmentCode,
    isActive,
    hardwareAssigned,
  });

  const formattedEmployees = employees.map(formatEmployeeListItem);

  return res.status(200).json(
    new ApiResponse(
      200,
      formattedEmployees,
      "Employees retrieved successfully",
      {
        pagination: {
          totalRecords,
          currentPage,
          totalPages,
        },
      }
    )
  );
});

/**
 * @route   GET /api/v1/employees/:employeeCode
 * @desc    Retrieve detailed employee profile
 * @access  Private (All authenticated users)
 */
export const getEmployeeByCode = asyncHandler(async (req, res) => {
  const { employeeCode } = req.params;
  const isSelf = req.employee?.employee_code === employeeCode;
  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);

  if (!isSelf && !isAdminOrHr) {
    throw new ApiError(403, "You can only view your own employee profile");
  }

  const employee = await EmployeeModel.findByCode(employeeCode);

  if (!employee) {
    throw new ApiError(404, `Employee with code '${employeeCode}' not found`);
  }

  return res.status(200).json(
    new ApiResponse(200, formatEmployeeProfile(employee), "Employee retrieved successfully")
  );
});

/**
 * @route   PUT /api/v1/employees/:employeeCode
 * @desc    Update employee profile. isActive can be set to false for deactivation.
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const updateEmployee = asyncHandler(async (req, res) => {
  const { employeeCode } = req.params;

  // Verify employee exists
  const existing = await EmployeeModel.findByCode(employeeCode);
  if (!existing) {
    throw new ApiError(404, `Employee with code '${employeeCode}' not found`);
  }

  const {
    firstName,
    lastName,
    email,
    phone,
    role,
    departmentCode,
    shiftId,
    baseSalary,
    salaryType,
    isActive,
  } = req.body;

  const requesterRole = req.employee?.role;
  if (existing.role === "SUPER_ADMIN" && requesterRole !== "SUPER_ADMIN") {
    throw new ApiError(403, "Only Super Admin can modify a Super Admin account");
  }

  // Validate role change strictly: only SUPER_ADMIN can assign/change system roles
  let normalizedRole;
  if (role !== undefined && role !== null && String(role).trim() !== "") {
    const ALLOWED_ROLES = ["SUPER_ADMIN", "HR_MANAGER", "SUPERVISOR", "EMPLOYEE"];
    const upperRole = String(role).trim().toUpperCase();
    if (ALLOWED_ROLES.includes(upperRole) && upperRole !== existing.role) {
      if (requesterRole !== "SUPER_ADMIN") {
        throw new ApiError(403, "Only Super Admin can change user roles");
      }
      normalizedRole = upperRole;
    }
  }

  // Validate departmentCode if provided
  if (departmentCode !== undefined) {
    const deptCheck = await query(
      "SELECT department_code FROM departments WHERE department_code = $1",
      [departmentCode]
    );
    if (deptCheck.rows.length === 0) {
      throw new ApiError(400, `Department '${departmentCode}' does not exist`);
    }
  }

  // Validate shiftId if provided
  if (shiftId !== undefined) {
    const shiftCheck = await query("SELECT id FROM shifts WHERE id = $1", [shiftId]);
    if (shiftCheck.rows.length === 0) {
      throw new ApiError(400, `Shift with ID '${shiftId}' does not exist`);
    }
  }

  // Validate email uniqueness if changed
  if (email !== undefined && email !== existing.email) {
    const existingEmail = await EmployeeModel.findByEmail(email);
    if (existingEmail && existingEmail.employee_code !== employeeCode) {
      throw new ApiError(409, `Employee with email '${email}' already exists`);
    }
  }

  const updated = await EmployeeModel.update(employeeCode, {
    firstName,
    lastName,
    email,
    phone,
    role: normalizedRole,
    departmentCode,
    shiftId,
    baseSalary,
    salaryType,
    isActive,
  });

  if (!updated) {
    throw new ApiError(500, "Failed to update employee profile");
  }

  return res.status(200).json(
    new ApiResponse(200, null, "Employee profile updated successfully")
  );
});

/**
 * @route   POST /api/v1/employees/:employeeCode/biometrics
 * @desc    Enroll or update an employee's 512-d face template (self via Profile or HR/Admin)
 * @access  Private (Self-update for employee or SUPER_ADMIN / HR_MANAGER)
 */
export const uploadEmployeeBiometrics = asyncHandler(async (req, res) => {
  const { employeeCode } = req.params;

  // Allow employees to enroll/update their own face from Profile, or HR/Admin on their behalf
  const isSelf = req.employee?.employee_code === employeeCode;
  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);
  if (!isSelf && !isAdminOrHr) {
    throw new ApiError(403, "You can only enroll or update face data for your own employee account");
  }

  // Verify employee exists
  const employee = await EmployeeModel.findByCode(employeeCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${employeeCode}' not found`);
  }

  // Validate uploaded image
  if (!req.file) {
    throw new ApiError(400, "Image file is required. Send as 'image' in multipart/form-data.");
  }

  // Detect single face, run quality checks, align landmarks, and extract 512-d ArcFace vector
  const vector = await extractBiometricVector(req.file.buffer);
  const vectorString = vectorToPgString(vector);

  const isUpdate = Boolean(employee.has_biometric_data);
  const stored = await EmployeeModel.updateBiometrics(employeeCode, vectorString);
  if (!stored) {
    throw new ApiError(500, "Failed to persist face template");
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      { employeeCode, updated: isUpdate },
      isUpdate
        ? "Face embedding updated successfully"
        : "Face embedding extracted and enrolled successfully"
    )
  );
});

/**
 * @route   DELETE /api/v1/employees/:employeeCode/biometrics
 * @desc    Clear stored facial vector for an employee
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const deleteEmployeeBiometrics = asyncHandler(async (req, res) => {
  const { employeeCode } = req.params;

  const employee = await EmployeeModel.findByCode(employeeCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${employeeCode}' not found`);
  }

  const deleted = await EmployeeModel.deleteBiometrics(employeeCode);
  if (!deleted) {
    throw new ApiError(500, "Failed to delete face template");
  }

  return res.status(200).json(
    new ApiResponse(200, { employeeCode }, "Biometric template removed successfully")
  );
});

/**
 * @route   DELETE /api/v1/employees/:employeeCode
 * @desc    Delete an employee record
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const deleteEmployee = asyncHandler(async (req, res) => {
  const { employeeCode } = req.params;

  const employee = await EmployeeModel.findByCode(employeeCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${employeeCode}' not found`);
  }

  // Prevent deleting oneself
  const requesterCode = req.employee?.employee_code || req.user?.employee_code;
  if (requesterCode === employeeCode) {
    throw new ApiError(400, "You cannot delete your own account");
  }

  if (
    ["SUPER_ADMIN", "HR_MANAGER"].includes(employee.role) &&
    req.employee?.role !== "SUPER_ADMIN"
  ) {
    throw new ApiError(403, "Only Super Admin can delete Admin or HR accounts");
  }

  await query("DELETE FROM employees WHERE employee_code = $1", [employeeCode]);

  return res.status(200).json(
    new ApiResponse(200, { employeeCode }, "Employee deleted successfully")
  );
});
