import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { EmployeeModel } from "../models/employee.model.js";
import { AttendanceModel } from "../models/attendance.model.js";
import { ShiftModel } from "../models/shift.model.js";
import { calculateShiftAttendance } from "../utils/attendance.js";
import { COOKIE_OPTIONS } from "../constant.js";
import { query } from "../db/index.js";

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

  // Create new employee — public registration ALWAYS enforces EMPLOYEE role
  const createdEmployee = await EmployeeModel.create({
    employeeCode: employeeCode.trim(),
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email?.trim() || null,
    phone: phone?.trim() || null,
    role: "EMPLOYEE",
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
        employeeCode: createdEmployee.employee_code,
        firstName: createdEmployee.first_name,
        lastName: createdEmployee.last_name,
        email: createdEmployee.email,
        phone: createdEmployee.phone,
        role: createdEmployee.role,
        departmentCode: createdEmployee.department_code,
        shiftId: createdEmployee.shift_id,
        baseSalary: createdEmployee.base_salary,
        salaryType: createdEmployee.salary_type,
        isActive: createdEmployee.is_active,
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
 * @desc    Clear authentication cookies and finalize any active WEB/MOBILE attendance session
 * @access  Private (Authenticated)
 */
export const logoutUser = asyncHandler(async (req, res) => {
  let checkedOutSession = null;
  const employeeCode = req.user?.employee_code;
  const shouldCloseAttendance =
    req.body?.closeAttendanceSession === true ||
    ["EMPLOYEE", "SUPERVISOR"].includes(req.user?.role);

  if (employeeCode && shouldCloseAttendance) {
    const activeWebSession = await AttendanceModel.findActiveSessionByEmployee(employeeCode, [
      "WEB",
      "MOBILE",
    ]);

    if (activeWebSession) {
      const checkOutTime = new Date().toISOString();
      const shift = req.user.shift_id ? await ShiftModel.findById(req.user.shift_id) : null;
      const priorWorkedMinutes =
        (Number(activeWebSession.total_regular_minutes) || 0) +
        (Number(activeWebSession.total_overtime_minutes) || 0);
      const {
        totalRegularMinutes,
        totalOvertimeMinutes,
        status,
        needsHrReview,
        hrReviewReason,
      } = calculateShiftAttendance(
        activeWebSession.check_in_time,
        checkOutTime,
        shift,
        priorWorkedMinutes
      );

      checkedOutSession = await AttendanceModel.updateSessionCheckOut(activeWebSession.id, {
        checkOutTime,
        totalRegularMinutes,
        totalOvertimeMinutes,
        status,
        needsHrReview,
        hrReviewReason:
          needsHrReview && hrReviewReason
            ? `${hrReviewReason} (checked out on portal logout)`
            : hrReviewReason,
      });
    }
  }

  return res
    .status(200)
    .clearCookie("token", COOKIE_OPTIONS)
    .clearCookie("refreshToken", COOKIE_OPTIONS)
    .json(
      new ApiResponse(
        200,
        {
          autoCheckedOut: Boolean(checkedOutSession),
          session: checkedOutSession,
        },
        "User logged out successfully"
      )
    );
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
