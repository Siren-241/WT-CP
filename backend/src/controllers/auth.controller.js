import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { EmployeeModel } from "../models/employee.model.js";
import { COOKIE_OPTIONS } from "../constant.js";

/**
 * Generate Access and Refresh Tokens for a user
 * @param {Object} user
 * @returns {Promise<{token: string, refreshToken: string}>}
 */
const generateAccessAndRefreshTokens = async (employee) => {
  try {
    const token = EmployeeModel.generateAccessToken(employee);
    const refreshToken = EmployeeModel.generateRefreshToken(employee);
    return { token, refreshToken };
  } catch (error) {
    throw new ApiError(500, "Failed to generate authentication tokens");
  }
};

/**
 * @route   POST /api/v1/auth/login
 * @desc    Authenticate user & return JWT tokens
 * @access  Public
 */
export const loginUser = asyncHandler(async (req, res) => {
  const { employeeCode, email, identifier, password } = req.body;
  const loginId = (employeeCode || email || identifier || "").trim();

  if (!loginId || !password) {
    throw new ApiError(400, "Employee code or email and password are required");
  }

  let employee = await EmployeeModel.findByEmployeeCode(loginId);
  if (!employee) {
    employee = await EmployeeModel.findByEmail(loginId);
  }

  if (!employee) {
    throw new ApiError(401, "Invalid employee code or password");
  }

  if (!employee.is_active) {
    throw new ApiError(403, "Account is deactivated. Please contact your administrator.");
  }

  const isPasswordValid = await EmployeeModel.comparePassword(password, employee.password_hash);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid employee code or password");
  }

  const { token, refreshToken } = await generateAccessAndRefreshTokens(employee);

  return res
    .status(200)
    .cookie("token", token, COOKIE_OPTIONS)
    .cookie("refreshToken", refreshToken, COOKIE_OPTIONS)
    .json(
      new ApiResponse(
        200,
        {
          token,
          accessToken: token,
          refreshToken,
          user: {
            id: employee.employee_code,
            employeeCode: employee.employee_code,
            firstName: employee.first_name,
            lastName: employee.last_name,
            name: `${employee.first_name || ""} ${employee.last_name || ""}`.trim() || employee.employee_code,
            email: employee.email,
            role: employee.role,
            departmentCode: employee.department_code,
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
    decodedToken = EmployeeModel.verifyRefreshToken(incomingRefreshToken);
  } catch (error) {
    throw new ApiError(401, error?.message || "Invalid or expired refresh token");
  }

  const employee = await EmployeeModel.findByEmployeeCode(decodedToken.employeeCode);

  if (!employee) {
    throw new ApiError(401, "Invalid refresh token: employee not found");
  }

  if (!employee.is_active) {
    throw new ApiError(403, "Account is deactivated. Please contact your administrator.");
  }

  const { token, refreshToken: newRefreshToken } = await generateAccessAndRefreshTokens(employee);

  return res
    .status(200)
    .cookie("token", token, COOKIE_OPTIONS)
    .cookie("refreshToken", newRefreshToken, COOKIE_OPTIONS)
    .json(
      new ApiResponse(
        200,
        {
          token,
          accessToken: token,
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

  const employee = await EmployeeModel.findByEmployeeCode(req.user.employee_code);

  if (!employee) {
    throw new ApiError(404, "Employee not found");
  }

  const isPasswordCorrect = await EmployeeModel.comparePassword(
    currentPassword,
    employee.password_hash
  );

  if (!isPasswordCorrect) {
    throw new ApiError(400, "Current password does not match");
  }

  await EmployeeModel.updatePassword(employee.employee_code, newPassword);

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
