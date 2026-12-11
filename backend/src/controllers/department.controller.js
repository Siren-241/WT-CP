import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  DEFAULT_DEPARTMENT_CODE,
  DEFAULT_DEPARTMENT_NAME,
  DepartmentModel,
} from "../models/department.model.js";

/**
 * Format department database record to API Contract format
 * @param {Object} dept
 * @returns {Object}
 */
const formatDepartmentResponse = (dept) => ({
  departmentCode: dept.department_code,
  name: dept.name,
  isMobileEnabled: dept.is_mobile_enabled ?? false,
  isDefault: dept.department_code === DEFAULT_DEPARTMENT_CODE,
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
  if (code === DEFAULT_DEPARTMENT_CODE) {
    throw new ApiError(409, `'${DEFAULT_DEPARTMENT_NAME}' is a reserved system department`);
  }
  const mobileEnabled =
    isMobileEnabled !== undefined
      ? Boolean(isMobileEnabled)
      : is_mobile_enabled !== undefined
      ? Boolean(is_mobile_enabled)
      : false;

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
  let departments = await DepartmentModel.findAll();
  if (!departments.some((d) => d.department_code === DEFAULT_DEPARTMENT_CODE)) {
    await DepartmentModel.ensureDefaultDepartment();
    departments = await DepartmentModel.findAll();
  }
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
    if (
      code === DEFAULT_DEPARTMENT_CODE &&
      name.trim().toLowerCase() !== DEFAULT_DEPARTMENT_NAME.toLowerCase()
    ) {
      throw new ApiError(403, `${DEFAULT_DEPARTMENT_NAME} cannot be renamed`);
    }
    updatePayload.name = code === DEFAULT_DEPARTMENT_CODE ? DEFAULT_DEPARTMENT_NAME : name.trim();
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
  if (code === DEFAULT_DEPARTMENT_CODE) {
    throw new ApiError(403, `${DEFAULT_DEPARTMENT_NAME} cannot be deleted`);
  }

  const existingDept = await DepartmentModel.findByCode(code);

  if (!existingDept) {
    throw new ApiError(404, `Department with code '${code}' not found`);
  }

  const { deleted, reassignedCount } = await DepartmentModel.reassignAndDelete(code);
  if (!deleted) {
    throw new ApiError(500, `Failed to delete department '${code}'`);
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        departmentCode: code,
        reassignedTo: DEFAULT_DEPARTMENT_CODE,
        reassignedToName: DEFAULT_DEPARTMENT_NAME,
        reassignedEmployees: reassignedCount,
      },
      reassignedCount > 0
        ? `Department '${code}' deleted and ${reassignedCount} employee(s) reassigned to ${DEFAULT_DEPARTMENT_NAME}`
        : `Department '${code}' deleted successfully`
    )
  );
});
