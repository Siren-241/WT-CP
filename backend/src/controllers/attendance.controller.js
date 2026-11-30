import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { EmployeeModel } from "../models/employee.model.js";
import { ShiftModel } from "../models/shift.model.js";
import { query } from "../db/index.js";
import { calculateShiftAttendance } from "../utils/attendance.js";

const ATTENDANCE_STATUSES = new Set([
  "PRESENT",
  "HALF_DAY",
  "ABSENT",
  "ON_LEAVE",
  "IN_PROGRESS",
  "REQUIRES_HR_REVIEW",
]);

function parseAttendanceTimestamp(value, fieldName) {
  const timestamp = new Date(value);
  if (!value || Number.isNaN(timestamp.getTime())) {
    throw new ApiError(400, `${fieldName} must be a valid date and time`);
  }
  return timestamp;
}

/**
 * @route   GET /api/v1/attendance/recent
 * @desc    Fetch recent attendance check-in sessions
 * @access  Private (All authenticated employees)
 */
export const getRecentAttendance = asyncHandler(async (req, res) => {
  const result = await query(`
    SELECT 
      s.id,
      s.employee_code,
      e.first_name,
      e.last_name,
      e.department_code,
      d.name AS department_name,
      sh.shift_name AS shift,
      s.source,
      s.check_in_time,
      s.check_out_time,
      s.total_regular_minutes,
      s.total_overtime_minutes,
      s.status
    FROM attendance_sessions s
    LEFT JOIN employees e ON s.employee_code = e.employee_code
    LEFT JOIN departments d ON e.department_code = d.department_code
    LEFT JOIN shifts sh ON e.shift_id = sh.id
    ORDER BY s.check_in_time DESC
    LIMIT 50
  `);

  const formatted = result.rows.map((row) => ({
    id: row.id,
    employee_code: row.employee_code,
    name: [row.first_name, row.last_name].filter(Boolean).join(" ") || row.employee_code,
    department_code: row.department_code,
    department: row.department_name,
    shift: row.shift || "Standard",
    time: row.check_in_time ? new Date(row.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "—",
    source: row.source === "HARDWARE" ? "Hardware RFID" : row.source === "MOBILE" ? "Mobile GPS" : "Web Portal",
    terminal: row.source === "HARDWARE" ? "Main Gate Terminal" : "Employee Portal",
    status: row.status,
    checkInTime: row.check_in_time,
    checkOutTime: row.check_out_time,
    isOvertime: (row.total_overtime_minutes || 0) > 0,
  }));

  return res.status(200).json(
    new ApiResponse(200, formatted, "Recent attendance fetched successfully")
  );
});

/**
 * @route   POST /api/v1/attendance/manual
 * @desc    Manually record attendance (check in, check out, or status override) by HR/Admin
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const recordManualAttendance = asyncHandler(async (req, res) => {
  const { employeeCode, date, checkInTime, checkOutTime, status } = req.body;

  if (typeof employeeCode !== "string" || !employeeCode.trim()) {
    throw new ApiError(400, "employeeCode is required");
  }

  const cleanCode = employeeCode.trim();
  const employee = await EmployeeModel.findByEmployeeCode(cleanCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${cleanCode}' not found`);
  }

  const attendanceDate = date || new Date().toISOString().slice(0, 10);
  if (
    typeof attendanceDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate) ||
    Number.isNaN(Date.parse(`${attendanceDate}T00:00:00.000Z`)) ||
    new Date(`${attendanceDate}T00:00:00.000Z`).toISOString().slice(0, 10) !== attendanceDate
  ) {
    throw new ApiError(400, "date must be a valid YYYY-MM-DD date");
  }
  if (status !== undefined && !ATTENDANCE_STATUSES.has(status)) {
    throw new ApiError(400, `status must be one of: ${[...ATTENDANCE_STATUSES].join(", ")}`);
  }
  if (!checkInTime) {
    throw new ApiError(400, "checkInTime is required because the attendance table requires a check-in timestamp");
  }
  const effectiveCheckIn = parseAttendanceTimestamp(checkInTime, "checkInTime");
  const effectiveCheckOut = checkOutTime ? parseAttendanceTimestamp(checkOutTime, "checkOutTime") : null;
  if (effectiveCheckOut && effectiveCheckOut < effectiveCheckIn) {
    throw new ApiError(400, "checkOutTime cannot be earlier than checkInTime");
  }

  const shift = employee.shift_id ? await ShiftModel.findById(employee.shift_id) : null;
  const attendanceTotals = effectiveCheckOut
    ? calculateShiftAttendance(effectiveCheckIn, effectiveCheckOut, shift)
    : { totalRegularMinutes: 0, totalOvertimeMinutes: 0, status: "IN_PROGRESS" };
  const attendanceStatus = status === "IN_PROGRESS" && effectiveCheckOut
    ? attendanceTotals.status
    : (status || attendanceTotals.status);

  const text = `
    INSERT INTO attendance_sessions (
      employee_code,
      attendance_date,
      source,
      check_in_time,
      check_out_time,
      total_regular_minutes,
      total_overtime_minutes,
      status,
      created_at,
      updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
    RETURNING *;
  `;

  let result;
  try {
    result = await query(text, [
      employee.employee_code,
      attendanceDate,
      "WEB",
      effectiveCheckIn,
      effectiveCheckOut,
      attendanceTotals.totalRegularMinutes,
      attendanceTotals.totalOvertimeMinutes,
      attendanceStatus,
    ]);
  } catch (error) {
    if (error.code === "23505") {
      throw new ApiError(409, `Attendance for ${employee.employee_code} on ${attendanceDate} already exists`);
    }
    throw error;
  }

  return res.status(201).json(
    new ApiResponse(201, result.rows[0], "Attendance recorded successfully")
  );
});

/**
 * @route   PUT /api/v1/attendance/:sessionId
 * @desc    Update existing attendance session by HR/Admin
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const updateAttendanceSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const { status, checkInTime, checkOutTime, totalRegularMinutes, totalOvertimeMinutes } = req.body;

  if (!sessionId) {
    throw new ApiError(400, "sessionId parameter is required");
  }
  if (status !== undefined && !ATTENDANCE_STATUSES.has(status)) {
    throw new ApiError(400, `status must be one of: ${[...ATTENDANCE_STATUSES].join(", ")}`);
  }

  const existingResult = await query(
    "SELECT employee_code, check_in_time, check_out_time FROM attendance_sessions WHERE id = $1",
    [sessionId]
  );
  const existingSession = existingResult.rows[0];
  if (!existingSession) {
    throw new ApiError(404, `Attendance session '${sessionId}' not found`);
  }

  const updates = [];
  const values = [];
  let paramIdx = 1;
  const timestampsChanged = checkInTime !== undefined || checkOutTime !== undefined;
  const effectiveCheckIn = checkInTime === undefined
    ? new Date(existingSession.check_in_time)
    : parseAttendanceTimestamp(checkInTime, "checkInTime");
  const effectiveCheckOut = checkOutTime === undefined
    ? (existingSession.check_out_time ? new Date(existingSession.check_out_time) : null)
    : (checkOutTime ? parseAttendanceTimestamp(checkOutTime, "checkOutTime") : null);

  if (effectiveCheckOut && effectiveCheckOut < effectiveCheckIn) {
    throw new ApiError(400, "checkOutTime cannot be earlier than checkInTime");
  }

  if (status !== undefined) {
    updates.push(`status = $${paramIdx++}`);
    values.push(status);
  }
  if (checkInTime !== undefined) {
    updates.push(`check_in_time = $${paramIdx++}`);
    values.push(effectiveCheckIn);
  }
  if (checkOutTime !== undefined) {
    updates.push(`check_out_time = $${paramIdx++}`);
    values.push(effectiveCheckOut);
  }
  if (timestampsChanged) {
    const employee = await EmployeeModel.findByEmployeeCode(existingSession.employee_code);
    const shift = employee?.shift_id ? await ShiftModel.findById(employee.shift_id) : null;
    const totals = effectiveCheckOut
      ? calculateShiftAttendance(effectiveCheckIn, effectiveCheckOut, shift)
      : { totalRegularMinutes: 0, totalOvertimeMinutes: 0, status: "IN_PROGRESS" };
    updates.push(`total_regular_minutes = $${paramIdx++}`);
    values.push(totals.totalRegularMinutes);
    updates.push(`total_overtime_minutes = $${paramIdx++}`);
    values.push(totals.totalOvertimeMinutes);
    if (status === undefined || (status === "IN_PROGRESS" && effectiveCheckOut)) {
      updates.push(`status = $${paramIdx++}`);
      values.push(totals.status);
    }
  }
  if (totalRegularMinutes !== undefined) {
    if (!Number.isInteger(Number(totalRegularMinutes)) || Number(totalRegularMinutes) < 0) {
      throw new ApiError(400, "totalRegularMinutes must be a non-negative integer");
    }
    updates.push(`total_regular_minutes = $${paramIdx++}`);
    values.push(Number(totalRegularMinutes));
  }
  if (totalOvertimeMinutes !== undefined) {
    if (!Number.isInteger(Number(totalOvertimeMinutes)) || Number(totalOvertimeMinutes) < 0) {
      throw new ApiError(400, "totalOvertimeMinutes must be a non-negative integer");
    }
    updates.push(`total_overtime_minutes = $${paramIdx++}`);
    values.push(Number(totalOvertimeMinutes));
  }

  if (updates.length === 0) {
    throw new ApiError(400, "No valid fields provided for update");
  }

  updates.push(`updated_at = NOW()`);
  values.push(sessionId);

  const text = `
    UPDATE attendance_sessions
    SET ${updates.join(", ")}
    WHERE id = $${paramIdx}
    RETURNING *;
  `;

  const result = await query(text, values);

  return res.status(200).json(
    new ApiResponse(200, result.rows[0], "Attendance session updated successfully")
  );
});
