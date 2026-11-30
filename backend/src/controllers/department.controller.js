import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { DepartmentModel } from "../models/department.model.js";

/**
 * Format department database record to API Contract format
 * @param {Object} dept
 * @returns {Object}
 */
const formatDepartmentResponse = (dept) => ({
  departmentCode: dept.department_code,
  name: dept.name,
  isMobileEnabled: dept.is_mobile_enabled ?? false,
});

/**
 * @route   POST /api/v1/departments
 * @desc    Create a new department
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const createDepartment = asyncHandler(async (req, res) => {
  const {
    departmentCode,
    department_code,
    name,
    isMobileEnabled,
    is_mobile_enabled,
  } = req.body;

  const rawCode = departmentCode || department_code;
  const rawName = name;

  if (!rawCode || !rawCode.trim()) {
    throw new ApiError(400, "departmentCode is required");
  }

  if (!rawName || !rawName.trim()) {
    throw new ApiError(400, "name is required");
  }

  const code = rawCode.trim().toUpperCase();
  const trimmedName = rawName.trim();
  const mobileEnabled =
    isMobileEnabled !== undefined
      ? Boolean(isMobileEnabled)
      : is_mobile_enabled !== undefined
      ? Boolean(is_mobile_enabled)
      : false;
  if (
    req.employee.role !== "SUPER_ADMIN" &&
    Boolean(isMobileEnabled ?? is_mobile_enabled)
  ) {
    throw new ApiError(403, "Only a SUPER_ADMIN can enable mobile attendance for a department");
  }

  // Check if department code already exists
  const existingDept = await DepartmentModel.findByCode(code);
  if (existingDept) {
    throw new ApiError(409, `Department with code '${code}' already exists`);
  }

  const newDept = await DepartmentModel.create({
    departmentCode: code,
    name: trimmedName,
    isMobileEnabled: mobileEnabled,
  });

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        formatDepartmentResponse(newDept),
        "Department created successfully"
      )
    );
});

/**
 * @route   GET /api/v1/departments
 * @desc    Retrieve all registered departments
 * @access  Private (All authenticated users)
 */
export const getAllDepartments = asyncHandler(async (req, res) => {
  const departments = await DepartmentModel.findAll();
  const formattedDepartments = departments.map(formatDepartmentResponse);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        formattedDepartments,
        "Departments retrieved successfully"
      )
    );
});

/**
 * @route   GET /api/v1/departments/:departmentCode
 * @desc    Retrieve a single department by departmentCode
 * @access  Private (All authenticated users)
 */
export const getDepartmentByCode = asyncHandler(async (req, res) => {
  const { departmentCode } = req.params;

  if (!departmentCode || !departmentCode.trim()) {
    throw new ApiError(400, "departmentCode parameter is required");
  }

  const code = departmentCode.trim().toUpperCase();
  const department = await DepartmentModel.findByCode(code);

  if (!department) {
    throw new ApiError(404, `Department with code '${code}' not found`);
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        formatDepartmentResponse(department),
        "Department retrieved successfully"
      )
    );
});

/**
 * @route   PUT /api/v1/departments/:departmentCode
 * @desc    Update department details
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const updateDepartment = asyncHandler(async (req, res) => {
  const { departmentCode } = req.params;
  const {
    name,
    isMobileEnabled,
    is_mobile_enabled,
  } = req.body;

  if (!departmentCode || !departmentCode.trim()) {
    throw new ApiError(400, "departmentCode parameter is required");
  }

  const code = departmentCode.trim().toUpperCase();
  const existingDept = await DepartmentModel.findByCode(code);

  if (!existingDept) {
    throw new ApiError(404, `Department with code '${code}' not found`);
  }

  const updatePayload = {};

  if (name !== undefined) {
    if (!name.trim()) {
      throw new ApiError(400, "Department name cannot be empty");
    }
    updatePayload.name = name.trim();
  }

  if (
    req.employee.role !== "SUPER_ADMIN" &&
    (isMobileEnabled !== undefined || is_mobile_enabled !== undefined)
  ) {
    throw new ApiError(403, "Only a SUPER_ADMIN can change department mobile attendance settings");
  }

  if (isMobileEnabled !== undefined) {
    updatePayload.isMobileEnabled = Boolean(isMobileEnabled);
  } else if (is_mobile_enabled !== undefined) {
    updatePayload.isMobileEnabled = Boolean(is_mobile_enabled);
  }

  const updatedDept = await DepartmentModel.update(code, updatePayload);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        formatDepartmentResponse(updatedDept),
        "Department updated successfully"
      )
    );
});

/**
 * @route   DELETE /api/v1/departments/:departmentCode
 * @desc    Delete a department (if no employees are assigned)
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const deleteDepartment = asyncHandler(async (req, res) => {
  const { departmentCode } = req.params;

  if (!departmentCode || !departmentCode.trim()) {
    throw new ApiError(400, "departmentCode parameter is required");
  }

  const code = departmentCode.trim().toUpperCase();
  const existingDept = await DepartmentModel.findByCode(code);

  if (!existingDept) {
    throw new ApiError(404, `Department with code '${code}' not found`);
  }

  // Prevent deletion if employees are assigned to this department
  const employeeCount = await DepartmentModel.countAssignedEmployees(code);
  if (employeeCount > 0) {
    throw new ApiError(
      400,
      `Cannot delete department '${code}' because ${employeeCount} employee(s) are assigned to it.`
    );
  }

  await DepartmentModel.delete(code);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { departmentCode: code },
        "Department deleted successfully"
      )
    );
});
