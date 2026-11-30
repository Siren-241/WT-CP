import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { AttendanceModel } from "../models/attendance.model.js";
import { EmployeeModel } from "../models/employee.model.js";
import { DepartmentModel } from "../models/department.model.js";
import { ShiftModel } from "../models/shift.model.js";
import { SettingsModel } from "../models/settings.model.js";
import { query } from "../db/index.js";
import { extractBiometricVector, vectorToPgString } from "../utils/biometrics.js";
import {
  truncateEarlyArrival,
  calculateShiftAttendance,
  isIpAllowed,
  isWifiAllowed,
  isWithinGeofence,
} from "../utils/attendance.js";
import { TRACKING_STATES } from "../constant.js";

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
 * @route   POST /api/v1/attendance/verify-face
 * @desc    Initialize a Web Portal or Mobile App attendance session by verifying camera face frame.
 * @access  Private (All authenticated employees)
 */
export const verifyFace = asyncHandler(async (req, res) => {
  const employeeCode = req.employee.employee_code;
  const { source = "WEB", clientIp, wifiBssid, wifiSsid, locationLat, locationLng } = req.body;

  // Validate source
  const normalizedSource = source?.toUpperCase();
  if (!["WEB", "MOBILE"].includes(normalizedSource)) {
    throw new ApiError(400, "source must be either 'WEB' or 'MOBILE'");
  }

  // Validate uploaded camera frame
  if (!req.file) {
    throw new ApiError(400, "Image file is required. Send camera frame as 'image' field.");
  }

  // Fetch system settings
  const settings = await SettingsModel.getSettings();

  // If source is MOBILE, check mobile attendance policy.
  // Both the system master switch and the employee's department switch must allow it.
  if (normalizedSource === "MOBILE") {
    const department = req.employee.department_code
      ? await DepartmentModel.findByCode(req.employee.department_code)
      : null;

    const mobileAllowed =
      settings.mobile_attendance_enabled === true && department?.is_mobile_enabled === true;

    if (!mobileAllowed) {
      throw new ApiError(403, "Mobile attendance is disabled by company policy");
    }
  }

  // Validate network restrictions if configured
  const effectiveClientIp = clientIp || req.ip || req.headers["x-forwarded-for"];
  if (
    settings.allowed_ip_subnets &&
    settings.allowed_ip_subnets.length > 0 &&
    !isIpAllowed(effectiveClientIp, settings.allowed_ip_subnets)
  ) {
    throw new ApiError(403, "Access denied: Client IP is not within authorized networks");
  }

  if (
    wifiBssid &&
    settings.allowed_wifi_bssids &&
    settings.allowed_wifi_bssids.length > 0 &&
    !isWifiAllowed(wifiBssid, settings.allowed_wifi_bssids)
  ) {
    throw new ApiError(403, "Access denied: Wi-Fi BSSID is not authorized");
  }

  // Validate current location against the configured geofence, if one is set
  const geofenceConfigured =
    settings.geofence_latitude !== null && settings.geofence_longitude !== null;

  if (geofenceConfigured) {
    const hasCoordinates =
      locationLat !== undefined &&
      locationLat !== null &&
      String(locationLat).trim() !== "" &&
      locationLng !== undefined &&
      locationLng !== null &&
      String(locationLng).trim() !== "";

    const employeeLat = Number(locationLat);
    const employeeLng = Number(locationLng);

    const validLocation =
      hasCoordinates &&
      Number.isFinite(employeeLat) &&
      Number.isFinite(employeeLng) &&
      employeeLat >= -90 &&
      employeeLat <= 90 &&
      employeeLng >= -180 &&
      employeeLng <= 180;

    if (!validLocation) {
      throw new ApiError(
        400,
        "Current location is required and must be valid latitude/longitude coordinates"
      );
    }

    const radiusMeters = settings.geofence_radius_meters ?? 150;
    const withinGeofence = isWithinGeofence(
      employeeLat,
      employeeLng,
      Number(settings.geofence_latitude),
      Number(settings.geofence_longitude),
      Number(radiusMeters)
    );

    if (!withinGeofence) {
      throw new ApiError(
        403,
        "Attendance denied: you are outside the approved geofence"
      );
    }
  }

  // Extract 128-d biometric vector from uploaded camera frame
  const vector = extractBiometricVector(req.file.buffer);
  const vectorString = vectorToPgString(vector);

  // Compare against stored employee biometric embedding
  const matchResult = await EmployeeModel.compareBiometrics(employeeCode, vectorString);
  if (!matchResult) {
    throw new ApiError(400, "No biometric template enrolled for this employee. Contact HR.");
  }

  const similarity = parseFloat(matchResult.similarity);
  const confidenceScore = Math.round(similarity * 100) / 100;

  // Cosine similarity threshold for facial verification
  const MATCH_THRESHOLD = 0.6;
  if (similarity < MATCH_THRESHOLD) {
    throw new ApiError(
      401,
      `Face verification failed. Biometric match confidence (${confidenceScore}) is below required threshold.`
    );
  }

  // Check if employee already has an active session
  const activeSession = await AttendanceModel.findActiveSessionByEmployee(employeeCode);
  if (activeSession) {
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          sessionId: activeSession.id,
          checkInTime: activeSession.check_in_time,
          status: activeSession.status,
        },
        "Active session resumed",
        {
          matched: true,
          confidenceScore,
        }
      )
    );
  }

  // Channel collision check: Reject if active HARDWARE session exists
  const activeHardwareSession = await AttendanceModel.findActiveSessionByEmployee(employeeCode, [
    "HARDWARE",
  ]);
  if (activeHardwareSession) {
    throw new ApiError(
      409,
      "Active hardware attendance session already exists for this employee. Channel collision."
    );
  }

  // Fetch shift details for early arrival truncation
  const shift = req.employee.shift_id ? await ShiftModel.findById(req.employee.shift_id) : null;

  const now = new Date();
  const attendanceDate = now.toISOString().split("T")[0];
  const effectiveCheckIn = shift?.start_time
    ? truncateEarlyArrival(now, shift.start_time, attendanceDate)
    : now;

  const newSession = await AttendanceModel.createSession({
    employeeCode,
    attendanceDate,
    source: normalizedSource,
    checkInTime: effectiveCheckIn.toISOString(),
    status: "IN_PROGRESS",
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        sessionId: newSession.id,
        checkInTime: newSession.check_in_time,
        status: newSession.status,
      },
      "Attendance session initialized successfully",
      {
        matched: true,
        confidenceScore,
      }
    )
  );
});

/**
 * @route   POST /api/v1/attendance/ping
 * @desc    Ingest live keep-alive pings (array of 1) or offline cached pings (array up to 50)
 * @access  Private (All authenticated employees)
 */
export const recordPings = asyncHandler(async (req, res) => {
  const { sessionId, pings } = req.body;

  if (!sessionId) {
    throw new ApiError(400, "sessionId is required");
  }

  if (!Array.isArray(pings) || pings.length === 0) {
    throw new ApiError(400, "pings must be a non-empty array of ping objects");
  }

  if (pings.length > 50) {
    throw new ApiError(400, "pings array cannot exceed 50 items");
  }

  // Validate session exists and is active
  const session = await AttendanceModel.findById(sessionId);
  if (!session) {
    throw new ApiError(404, "Attendance session not found");
  }

  if (session.status !== "IN_PROGRESS" || session.check_out_time !== null) {
    throw new ApiError(400, "Cannot submit tracking pings for an inactive or completed session");
  }

  // Validate ownership
  if (
    session.employee_code !== req.employee.employee_code &&
    !["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee.role)
  ) {
    throw new ApiError(403, "You can only submit tracking pings for your own attendance session");
  }

  // Processing Rule: Validate ping timestamps against current server receipt time.
  // Timestamps exceeding current server time are rejected with a 400 Bad Request.
  const serverTimeWithGraceMs = Date.now() + 5000; // 5-second leeway for small network jitter

  const validStates = Object.values(TRACKING_STATES);

  const formattedPings = [];
  for (let i = 0; i < pings.length; i++) {
    const ping = pings[i];

    if (!ping.recordedAt) {
      throw new ApiError(400, `Ping at index ${i} is missing recordedAt timestamp`);
    }

    const recordedTime = new Date(ping.recordedAt);
    if (isNaN(recordedTime.getTime())) {
      throw new ApiError(400, `Ping at index ${i} contains invalid recordedAt timestamp`);
    }

    if (recordedTime.getTime() > serverTimeWithGraceMs) {
      throw new ApiError(
        400,
        `Ping timestamp (${ping.recordedAt}) exceeds current server time. Future timestamps are rejected.`
      );
    }

    const state = ping.state ? ping.state.toUpperCase() : "WORKING";
    if (!validStates.includes(state)) {
      throw new ApiError(
        400,
        `Invalid state '${ping.state}' at index ${i}. Valid states: ${validStates.join(", ")}`
      );
    }

    formattedPings.push({
      sessionId,
      employeeCode: session.employee_code,
      recordedAt: recordedTime.toISOString(),
      clientIp: ping.clientIp || req.ip || "127.0.0.1",
      wifiBssid: ping.wifiBssid || null,
      wifiSsid: ping.wifiSsid || null,
      locationLat: ping.locationLat !== undefined ? parseFloat(ping.locationLat) : null,
      locationLng: ping.locationLng !== undefined ? parseFloat(ping.locationLng) : null,
      state,
    });
  }

  // Batch insert pings into database
  await AttendanceModel.insertPingsWithState(formattedPings);

  return res.status(200).json(
    new ApiResponse(200, null, "Pings processed successfully", {
      pingsProcessed: formattedPings.length,
      sessionStatus: "IN_PROGRESS",
    })
  );
});

/**
 * @route   POST /api/v1/attendance/check-out
 * @desc    Manually terminate active Web or Mobile attendance session and compute hours
 * @access  Private (All authenticated employees)
 */
export const checkOut = asyncHandler(async (req, res) => {
  const { sessionId } = req.body;

  if (!sessionId) {
    throw new ApiError(400, "sessionId is required");
  }

  const session = await AttendanceModel.findById(sessionId);
  if (!session) {
    throw new ApiError(404, "Attendance session not found");
  }

  // Validate ownership
  if (
    session.employee_code !== req.employee.employee_code &&
    !["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee.role)
  ) {
    throw new ApiError(403, "You can only check out your own session");
  }

  if (session.check_out_time !== null) {
    throw new ApiError(400, "Session is already checked out");
  }

  // Fetch shift configuration
  const employee = await EmployeeModel.findByCode(session.employee_code);
  const shift = employee?.shift_id ? await ShiftModel.findById(employee.shift_id) : null;

  const checkOutTime = new Date().toISOString();
  const { totalRegularMinutes, totalOvertimeMinutes, status } = calculateShiftAttendance(
    session.check_in_time,
    checkOutTime,
    shift
  );

  const updatedSession = await AttendanceModel.updateSessionCheckOut(sessionId, {
    checkOutTime,
    totalRegularMinutes,
    totalOvertimeMinutes,
    status,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        checkOutTime: updatedSession.check_out_time,
        totalRegularMinutes: updatedSession.total_regular_minutes,
        totalOvertimeMinutes: updatedSession.total_overtime_minutes,
        status: updatedSession.status,
      },
      "Check-out recorded successfully"
    )
  );
});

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
