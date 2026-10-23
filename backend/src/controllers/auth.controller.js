import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { UserModel } from "../models/user.model.js";
import { COOKIE_OPTIONS } from "../constant.js";
import { query } from "../db/index.js";

/**
 * Generate Access and Refresh Tokens for a user
 * @param {Object} user
 * @returns {Promise<{token: string, refreshToken: string}>}
 */
const generateAccessAndRefreshTokens = async (user) => {
  try {
    const token = UserModel.generateAccessToken(user);
    const refreshToken = UserModel.generateRefreshToken(user);
    return { token, refreshToken };
  } catch (error) {
    throw new ApiError(500, "Failed to generate authentication tokens");
  }
};

/**
 * @route   POST /api/v1/auth/register
 * @desc    Register a new employee
 * @access  Public / Admin
 */
export const registerUser = asyncHandler(async (req, res) => {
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
  const existingEmployee = await UserModel.findByEmployeeCode(employeeCode.trim());
  if (existingEmployee) {
    throw new ApiError(409, `Employee with code '${employeeCode}' already exists`);
  }

  // Check if email already exists
  if (email && email.trim()) {
    const existingEmail = await UserModel.findByEmail(email.trim());
    if (existingEmail) {
      throw new ApiError(409, `Employee with email '${email}' already exists`);
    }
  }

  // Determine or validate departmentCode
  let finalDepartmentCode = departmentCode;
  if (!finalDepartmentCode) {
    const defaultDept = await query("SELECT department_code FROM departments LIMIT 1");
    if (defaultDept.rows.length === 0) {
      throw new ApiError(400, "No departments exist in system. Please create a department first.");
    }
    finalDepartmentCode = defaultDept.rows[0].department_code;
  } else {
    const deptCheck = await query(
      "SELECT department_code FROM departments WHERE department_code = $1",
      [finalDepartmentCode]
    );
    if (deptCheck.rows.length === 0) {
      throw new ApiError(400, `Department '${finalDepartmentCode}' does not exist`);
    }
  }

  // Determine or validate shiftId
  let finalShiftId = shiftId;
  if (!finalShiftId) {
    const defaultShift = await query("SELECT id FROM shifts LIMIT 1");
    if (defaultShift.rows.length === 0) {
      throw new ApiError(400, "No shifts exist in system. Please configure a shift first.");
    }
    finalShiftId = defaultShift.rows[0].id;
  } else {
    const shiftCheck = await query("SELECT id FROM shifts WHERE id = $1", [finalShiftId]);
    if (shiftCheck.rows.length === 0) {
      throw new ApiError(400, `Shift with ID '${finalShiftId}' does not exist`);
    }
  }

  // Create new employee
  const createdUser = await UserModel.create({
    employeeCode: employeeCode.trim(),
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email?.trim() || null,
    phone: phone?.trim() || null,
    role,
    departmentCode: finalDepartmentCode,
    shiftId: finalShiftId,
    baseSalary,
    salaryType,
    password,
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        employeeCode: createdUser.employee_code,
        firstName: createdUser.first_name,
        lastName: createdUser.last_name,
        email: createdUser.email,
        phone: createdUser.phone,
        role: createdUser.role,
        departmentCode: createdUser.department_code,
        shiftId: createdUser.shift_id,
        baseSalary: createdUser.base_salary,
        salaryType: createdUser.salary_type,
        isActive: createdUser.is_active,
      },
      "Employee registered successfully"
    )
  );
});

/**
 * @route   POST /api/v1/auth/login
 * @desc    Authenticate user & return JWT tokens
 * @access  Public
 */
export const loginUser = asyncHandler(async (req, res) => {
  const { employeeCode, password } = req.body;

  if (!employeeCode || !password) {
    throw new ApiError(400, "employeeCode and password are required");
  }

  const user = await UserModel.findByEmployeeCode(employeeCode.trim());

  if (!user) {
    throw new ApiError(401, "Invalid employee code or password");
  }

  if (!user.is_active) {
    throw new ApiError(403, "Account is deactivated. Please contact your administrator.");
  }

  const isPasswordValid = await UserModel.comparePassword(password, user.password_hash);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid employee code or password");
  }

  const { token, refreshToken } = await generateAccessAndRefreshTokens(user);

  return res
    .status(200)
    .cookie("token", token, COOKIE_OPTIONS)
    .cookie("refreshToken", refreshToken, COOKIE_OPTIONS)
    .json(
      new ApiResponse(
        200,
        {
          token,
          refreshToken,
          user: {
            employeeCode: user.employee_code,
            firstName: user.first_name,
            lastName: user.last_name,
            role: user.role,
          },
        },
        "Login successful"
      )
    );
});

/**
 * @route   POST /api/v1/auth/refresh-token
 * @desc    Issue new access token using valid refresh token
 * @access  Public
 */
export const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingRefreshToken =
    req.cookies?.refreshToken || req.body?.refreshToken;

  if (!incomingRefreshToken) {
    throw new ApiError(401, "Refresh token is missing");
  }

  let decodedToken;
  try {
    decodedToken = UserModel.verifyRefreshToken(incomingRefreshToken);
  } catch (error) {
    throw new ApiError(401, error?.message || "Invalid or expired refresh token");
  }

  const user = await UserModel.findByEmployeeCode(decodedToken.employeeCode);

  if (!user) {
    throw new ApiError(401, "Invalid refresh token: user not found");
  }

  if (!user.is_active) {
    throw new ApiError(403, "Account is deactivated. Please contact your administrator.");
  }

  const { token, refreshToken: newRefreshToken } = await generateAccessAndRefreshTokens(user);

  return res
    .status(200)
    .cookie("token", token, COOKIE_OPTIONS)
    .cookie("refreshToken", newRefreshToken, COOKIE_OPTIONS)
    .json(
      new ApiResponse(
        200,
        {
          token,
          refreshToken: newRefreshToken,
        },
        "Access token refreshed successfully"
      )
    );
});

/**
 * @route   POST /api/v1/auth/change-password
 * @desc    Update employee password
 * @access  Private (Authenticated)
 */
export const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, "currentPassword and newPassword are required");
  }

  if (newPassword.length < 6) {
    throw new ApiError(400, "New password must be at least 6 characters long");
  }

  const user = await UserModel.findByEmployeeCode(req.user.employee_code);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const isPasswordCorrect = await UserModel.comparePassword(
    currentPassword,
    user.password_hash
  );

  if (!isPasswordCorrect) {
    throw new ApiError(400, "Current password does not match");
  }

  await UserModel.updatePassword(user.employee_code, newPassword);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password updated successfully"));
});

/**
 * @route   POST /api/v1/auth/logout
 * @desc    Clear authentication cookies
 * @access  Private (Authenticated)
 */
export const logoutUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .clearCookie("token", COOKIE_OPTIONS)
    .clearCookie("refreshToken", COOKIE_OPTIONS)
    .json(new ApiResponse(200, {}, "User logged out successfully"));
});

/**
 * @route   GET /api/v1/auth/me
 * @desc    Get current user profile
 * @access  Private (Authenticated)
 */
export const getCurrentUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "Current user fetched successfully"));
});
