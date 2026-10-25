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
  employeeCode: emp.employee_code,
  firstName: emp.first_name,
  lastName: emp.last_name,
  departmentCode: emp.department_code,
  isActive: emp.is_active,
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
  if (!password || password.length < 6) {
    throw new ApiError(400, "password is required and must be at least 6 characters long");
  }

  // Check if employeeCode already exists
  const existingEmployee = await EmployeeModel.findByEmployeeCode(employeeCode.trim());
  if (existingEmployee) {
    throw new ApiError(409, `Employee with code '${employeeCode}' already exists`);
  }

  // Check if email already exists
  if (email && email.trim()) {
    const existingEmail = await EmployeeModel.findByEmail(email.trim());
    if (existingEmail) {
      throw new ApiError(409, `Employee with email '${email}' already exists`);
    }
  }

  // Validate departmentCode
  if (!departmentCode) {
    throw new ApiError(400, "departmentCode is required");
  }
  const deptCheck = await query(
    "SELECT department_code FROM departments WHERE department_code = $1",
    [departmentCode]
  );
  if (deptCheck.rows.length === 0) {
    throw new ApiError(400, `Department '${departmentCode}' does not exist`);
  }

  // Validate shiftId
  if (!shiftId) {
    throw new ApiError(400, "shiftId is required");
  }
  const shiftCheck = await query("SELECT id FROM shifts WHERE id = $1", [shiftId]);
  if (shiftCheck.rows.length === 0) {
    throw new ApiError(400, `Shift with ID '${shiftId}' does not exist`);
  }

  // Create new employee (reusing EmployeeModel.create which handles password hashing)
  const createdEmployee = await EmployeeModel.create({
    employeeCode: employeeCode.trim(),
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email?.trim() || null,
    phone: phone?.trim() || null,
    role,
    departmentCode,
    shiftId,
    baseSalary,
    salaryType,
    password,
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        employeeCode: createdEmployee.employee_code,
        firstName: createdEmployee.first_name,
        lastName: createdEmployee.last_name,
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
    departmentCode,
    shiftId,
    baseSalary,
    salaryType,
    isActive,
  } = req.body;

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
 * @desc    Upload facial image, extract 128-d vector, and store in database
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const uploadEmployeeBiometrics = asyncHandler(async (req, res) => {
  const { employeeCode } = req.params;

  // Verify employee exists
  const employee = await EmployeeModel.findByCode(employeeCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${employeeCode}' not found`);
  }

  // Validate uploaded image
  if (!req.file) {
    throw new ApiError(400, "Image file is required. Send as 'image' in multipart/form-data.");
  }

  // Extract 128-dimensional biometric vector from image buffer
  const vector = extractBiometricVector(req.file.buffer);
  const vectorString = vectorToPgString(vector);

  // Store the vector embedding
  const stored = await EmployeeModel.updateBiometrics(employeeCode, vectorString);

  if (!stored) {
    throw new ApiError(500, "Failed to store biometric vector");
  }

  return res.status(200).json(
    new ApiResponse(200, null, "Biometric vector extracted and stored successfully")
  );
});

/**
 * @route   DELETE /api/v1/employees/:employeeCode/biometrics
 * @desc    Delete stored biometric vector data for an employee
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const deleteEmployeeBiometrics = asyncHandler(async (req, res) => {
  const { employeeCode } = req.params;

  // Verify employee exists
  const employee = await EmployeeModel.findByCode(employeeCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${employeeCode}' not found`);
  }

  if (!employee.has_biometric_data) {
    throw new ApiError(400, "No biometric data exists for this employee");
  }

  const deleted = await EmployeeModel.deleteBiometrics(employeeCode);

  if (!deleted) {
    throw new ApiError(500, "Failed to delete biometric vector");
  }

  return res.status(200).json(
    new ApiResponse(200, null, "Biometric vector deleted successfully")
  );
});
