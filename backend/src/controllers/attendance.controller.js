import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { AttendanceModel } from "../models/attendance.model.js";
import { EmployeeModel } from "../models/employee.model.js";
import { DepartmentModel } from "../models/department.model.js";
import { ShiftModel } from "../models/shift.model.js";
import { SettingsModel } from "../models/settings.model.js";
import { extractBiometricVector, vectorToPgString } from "../utils/biometrics.js";
import {
  truncateEarlyArrival,
  calculateShiftAttendance,
  isIpAllowed,
  isWifiAllowed,
  isWithinGeofence,
} from "../utils/attendance.js";
import { TRACKING_STATES, ATTENDANCE_STATUS } from "../constant.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validate UUID strings before they reach PostgreSQL.
 * @param {string} value
 * @returns {boolean}
 */
const isValidUuid = (value) => typeof value === "string" && UUID_REGEX.test(value);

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
 * @route   POST /api/v1/attendance/sessions/:id/override
 * @desc    Manually override an active or closed attendance session and record an audit entry
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const overrideSession = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { checkInTime, checkOutTime, status, reason } = req.body;

  if (!isValidUuid(id)) {
    throw new ApiError(400, "Invalid attendance session id");
  }

  if (typeof reason !== "string" || reason.trim() === "") {
    throw new ApiError(400, "reason is required and must be a non-empty string");
  }

  if (checkInTime === undefined && checkOutTime === undefined && status === undefined) {
    throw new ApiError(
      400,
      "At least one of checkInTime, checkOutTime, or status is required"
    );
  }

  const existingSession = await AttendanceModel.findById(id);
  if (!existingSession) {
    throw new ApiError(404, "Attendance session not found");
  }

  let normalizedCheckInTime;
  if (checkInTime !== undefined) {
    if (checkInTime === null) {
      throw new ApiError(400, "checkInTime cannot be null");
    }
    const parsed = new Date(checkInTime);
    if (isNaN(parsed.getTime())) {
      throw new ApiError(400, "checkInTime must be a valid ISO timestamp");
    }
    normalizedCheckInTime = parsed.toISOString();
  }

  let normalizedCheckOutTime;
  if (checkOutTime !== undefined) {
    if (checkOutTime === null) {
      normalizedCheckOutTime = null;
    } else {
      const parsed = new Date(checkOutTime);
      if (isNaN(parsed.getTime())) {
        throw new ApiError(400, "checkOutTime must be a valid ISO timestamp or null");
      }
      normalizedCheckOutTime = parsed.toISOString();
    }
  }

  let normalizedStatus;
  if (status !== undefined) {
    normalizedStatus = typeof status === "string" ? status.toUpperCase() : status;
    if (!Object.values(ATTENDANCE_STATUS).includes(normalizedStatus)) {
      throw new ApiError(
        400,
        `status must be one of: ${Object.values(ATTENDANCE_STATUS).join(", ")}`
      );
    }
  }

  const effectiveCheckIn =
    normalizedCheckInTime !== undefined
      ? normalizedCheckInTime
      : existingSession.check_in_time;
  const effectiveCheckOut =
    normalizedCheckOutTime !== undefined
      ? normalizedCheckOutTime
      : existingSession.check_out_time;

  if (
    effectiveCheckIn &&
    effectiveCheckOut &&
    new Date(effectiveCheckOut).getTime() < new Date(effectiveCheckIn).getTime()
  ) {
    throw new ApiError(400, "checkOutTime cannot be earlier than checkInTime");
  }

  const employee = await EmployeeModel.findByCode(existingSession.employee_code);
  const shift = employee?.shift_id ? await ShiftModel.findById(employee.shift_id) : null;

  const changes = {};
  if (normalizedCheckInTime !== undefined) changes.checkInTime = normalizedCheckInTime;
  if (normalizedCheckOutTime !== undefined) changes.checkOutTime = normalizedCheckOutTime;
  if (normalizedStatus !== undefined) changes.status = normalizedStatus;

  const updatedSession = await AttendanceModel.overrideSessionWithAudit(
    id,
    changes,
    shift,
    req.employee.employee_code,
    reason.trim()
  );

  if (!updatedSession) {
    throw new ApiError(404, "Attendance session not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Session overridden successfully"));
});

/**
 * @route   GET /api/v1/attendance/sessions/:id/audit-log
 * @desc    Retrieve the manual modification audit trail for an attendance session
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const getSessionAuditLog = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!isValidUuid(id)) {
    throw new ApiError(400, "Invalid attendance session id");
  }

  const existingSession = await AttendanceModel.findById(id);
  if (!existingSession) {
    throw new ApiError(404, "Attendance session not found");
  }

  const auditLogs = await AttendanceModel.findAuditLogsBySessionId(id);

  const data = auditLogs.map((log) => ({
    modifiedAt: log.modified_at,
    modifiedByEmployeeCode: log.modified_by_employee_code,
    reason: log.reason,
    previousCheckInTime: log.previous_check_in_time,
    newCheckInTime: log.new_check_in_time,
    previousCheckOutTime: log.previous_check_out_time,
    newCheckOutTime: log.new_check_out_time,
    previousStatus: log.previous_status,
    newStatus: log.new_status,
  }));

  return res
    .status(200)
    .json(new ApiResponse(200, data, "Session audit log retrieved successfully"));
});
