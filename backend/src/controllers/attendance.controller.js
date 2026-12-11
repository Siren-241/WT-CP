import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { AttendanceModel } from "../models/attendance.model.js";
import { EmployeeModel } from "../models/employee.model.js";
import { DepartmentModel } from "../models/department.model.js";
import { ShiftModel } from "../models/shift.model.js";
import { SettingsModel } from "../models/settings.model.js";
import { getClient, query } from "../db/index.js";
import {
  extractBiometricVector,
  vectorToPgString,
  FACE_MATCH_THRESHOLD,
} from "../utils/biometrics.js";
import {
  getPlantISODate,
  truncateEarlyArrival,
  calculateShiftAttendance,
  isIpAllowed,
  isWifiAllowed,
  isWithinGeofence,
} from "../utils/attendance.js";
import { ATTENDANCE_STATUS, TRACKING_STATES } from "../constant.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertValidUuid(value, label) {
  if (typeof value !== "string" || !UUID_REGEX.test(value.trim())) {
    throw new ApiError(400, `${label} must be a valid UUID`);
  }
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

  // Detect single face, validate quality, align, and extract 512-d ArcFace embedding
  const vector = await extractBiometricVector(req.file.buffer);
  const vectorString = vectorToPgString(vector);

  // Verify against stored employee face embedding (never store here)
  const matchResult = await EmployeeModel.compareBiometrics(employeeCode, vectorString);
  if (!matchResult) {
    throw new ApiError(
      400,
      "No face data enrolled for this employee. Complete one-time face enrollment first."
    );
  }

  const similarity = parseFloat(matchResult.similarity);
  const confidenceScore = Math.round(similarity * 100) / 100;

  // Cosine similarity check against InsightFace ArcFace threshold
  if (similarity < FACE_MATCH_THRESHOLD) {
    throw new ApiError(
      401,
      `Face verification failed. Match confidence (${confidenceScore}) is below required threshold (${FACE_MATCH_THRESHOLD}).`
    );
  }

  // Close any orphaned WEB/MOBILE sessions before checking active session state
  await AttendanceModel.closeStaleWebSessions({ employeeCode });

  // Check if employee already has an active session
  const activeSession = await AttendanceModel.findActiveSessionByEmployee(employeeCode);
  if (activeSession) {
    const priorWorkedMinutes =
      (Number(activeSession.total_regular_minutes) || 0) +
      (Number(activeSession.total_overtime_minutes) || 0);
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          sessionId: activeSession.id,
          checkInTime: activeSession.check_in_time,
          source: activeSession.source,
          status: activeSession.status,
          priorWorkedMinutes,
          resumeCount: activeSession.resume_count || 0,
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

  const now = new Date();
  const attendanceDate = getPlantISODate(now);

  // Prevent check-in on a date covered by an APPROVED leave
  const approvedLeaveToday = await AttendanceModel.hasApprovedLeaveOnDate(
    employeeCode,
    attendanceDate
  );
  if (approvedLeaveToday) {
    throw new ApiError(
      409,
      `Check-in blocked: you have an approved ${approvedLeaveToday.leave_type} leave on ${attendanceDate}.`
    );
  }

  // Check if employee already has a session row for today's plant date
  const existingToday = await AttendanceModel.findSessionByEmployeeAndDate(
    employeeCode,
    attendanceDate
  );

  if (existingToday) {
    if (existingToday.status === "ON_LEAVE") {
      throw new ApiError(
        409,
        `Check-in blocked: you are marked ON_LEAVE on ${attendanceDate}.`
      );
    }
    if (existingToday.status === "ABSENT" && existingToday.check_out_time === null) {
      throw new ApiError(
        409,
        `Attendance for ${attendanceDate} is marked ABSENT. Contact HR to reopen today's session.`
      );
    }

    // Resume previously checked-out attendance (e.g., stepped out on company work & returned)
    const priorWorkedMinutes =
      (Number(existingToday.total_regular_minutes) || 0) +
      (Number(existingToday.total_overtime_minutes) || 0);
    const resumedSession = await AttendanceModel.resumeSession(existingToday.id, {
      checkInTime: now.toISOString(),
      source: normalizedSource,
      priorRegularMinutes: priorWorkedMinutes,
    });

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          sessionId: resumedSession.id,
          checkInTime: resumedSession.check_in_time,
          source: resumedSession.source,
          status: resumedSession.status,
          resumed: true,
          priorWorkedMinutes,
          resumeCount: resumedSession.resume_count || 1,
        },
        "Attendance session resumed successfully",
        {
          matched: true,
          confidenceScore,
        }
      )
    );
  }

  // Fetch shift details for early arrival truncation
  const shift = req.employee.shift_id ? await ShiftModel.findById(req.employee.shift_id) : null;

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
  assertValidUuid(sessionId, "sessionId");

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

  const settings = await SettingsModel.getSettings();
  const hasGeofence =
    settings?.geofence_latitude !== null &&
    settings?.geofence_latitude !== undefined &&
    settings?.geofence_longitude !== null &&
    settings?.geofence_longitude !== undefined;
  const geoCenterLat = hasGeofence ? parseFloat(settings.geofence_latitude) : null;
  const geoCenterLng = hasGeofence ? parseFloat(settings.geofence_longitude) : null;
  const geoRadiusMeters = hasGeofence ? parseFloat(settings.geofence_radius_meters || 100) : null;

  const validStates = Object.values(TRACKING_STATES);

  const formattedPings = [];
  let latestPingOutsideGeofence = false;
  let latestPingInsideGeofence = null;
  let latestGraceTimerReset = false;
  let latestEffectiveState = TRACKING_STATES.WORKING;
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

    let state = ping.state ? ping.state.toUpperCase() : "WORKING";
    if (!validStates.includes(state)) {
      throw new ApiError(
        400,
        `Invalid state '${ping.state}' at index ${i}. Valid states: ${validStates.join(", ")}`
      );
    }

    const parsedLat =
      ping.locationLat !== undefined && ping.locationLat !== null ? parseFloat(ping.locationLat) : null;
    const parsedLng =
      ping.locationLng !== undefined && ping.locationLng !== null ? parseFloat(ping.locationLng) : null;
    const locationLat = Number.isFinite(parsedLat) ? parsedLat : null;
    const locationLng = Number.isFinite(parsedLng) ? parsedLng : null;

    let withinGeo = true;
    let resetFromGeofence = false;
    if (hasGeofence && locationLat !== null && locationLng !== null) {
      withinGeo = isWithinGeofence(locationLat, locationLng, geoCenterLat, geoCenterLng, geoRadiusMeters);
      if (!withinGeo && state !== TRACKING_STATES.LEFT_WORK) {
        state = TRACKING_STATES.BOUNDARY_CASE;
      } else if (withinGeo && state === TRACKING_STATES.BOUNDARY_CASE) {
        // Person detected back inside approved geofence -> reset boundary grace timer & return to WORKING
        state = TRACKING_STATES.WORKING;
        resetFromGeofence = true;
      }
    }
    if (i === pings.length - 1) {
      const hasCoords = hasGeofence && locationLat !== null && locationLng !== null;
      latestPingOutsideGeofence = hasCoords && !withinGeo;
      latestPingInsideGeofence = hasCoords ? withinGeo : null;
      latestGraceTimerReset = resetFromGeofence;
      latestEffectiveState = state;
    }

    formattedPings.push({
      sessionId,
      employeeCode: session.employee_code,
      recordedAt: recordedTime.toISOString(),
      clientIp: ping.clientIp || req.ip || "127.0.0.1",
      wifiBssid: ping.wifiBssid || null,
      wifiSsid: ping.wifiSsid || null,
      locationLat,
      locationLng,
      state,
    });
  }

  // Batch insert pings into database
  await AttendanceModel.insertPingsWithState(formattedPings);

  // Automatic check-out if employee remains continuously outside geofence (>= 5 min default),
  // continuously in BOUNDARY_CASE without geofence (>= 5 min), or continuously in LEFT_WORK (>= 10 min)
  const outOfGeoMinutesRaw = Number(process.env.OUT_OF_GEOFENCE_CHECKOUT_MINUTES ?? 5);
  const outOfGeoMinutes =
    Number.isFinite(outOfGeoMinutesRaw) && outOfGeoMinutesRaw > 0 ? outOfGeoMinutesRaw : 5;
  const outOfGeoThresholdMs = outOfGeoMinutes * 60000 - 5000;
  const leftWorkThresholdMs = 10 * 60000 - 5000;

  const allPings = await AttendanceModel.getSessionPings(sessionId);
  let geoStreakStartMs = null;
  let boundaryStreakStartMs = null;
  let leftWorkStreakStartMs = null;

  if (hasGeofence && allPings.length > 0) {
    for (let i = allPings.length - 1; i >= 0; i -= 1) {
      const p = allPings[i];
      const lat =
        p.location_lat !== null && p.location_lat !== undefined ? parseFloat(p.location_lat) : null;
      const lng =
        p.location_lng !== null && p.location_lng !== undefined ? parseFloat(p.location_lng) : null;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) break;
      if (isWithinGeofence(lat, lng, geoCenterLat, geoCenterLng, geoRadiusMeters)) break;
      geoStreakStartMs = new Date(p.recorded_at).getTime();
    }
  }

  if (allPings.length > 0) {
    for (let i = allPings.length - 1; i >= 0; i -= 1) {
      const p = allPings[i];
      if (String(p.state || "").toUpperCase() !== TRACKING_STATES.BOUNDARY_CASE) break;
      boundaryStreakStartMs = new Date(p.recorded_at).getTime();
    }
    for (let i = allPings.length - 1; i >= 0; i -= 1) {
      const p = allPings[i];
      if (String(p.state || "").toUpperCase() !== TRACKING_STATES.LEFT_WORK) break;
      leftWorkStreakStartMs = new Date(p.recorded_at).getTime();
    }
  }

  const latestPingMs =
    allPings.length > 0 ? new Date(allPings[allPings.length - 1].recorded_at).getTime() : Date.now();
  const outOfGeoDurationMs = geoStreakStartMs !== null ? latestPingMs - geoStreakStartMs : 0;
  const boundaryDurationMs = boundaryStreakStartMs !== null ? latestPingMs - boundaryStreakStartMs : 0;
  const leftWorkDurationMs = leftWorkStreakStartMs !== null ? latestPingMs - leftWorkStreakStartMs : 0;

  let autoCheckoutReason = null;
  if (geoStreakStartMs !== null && outOfGeoDurationMs >= outOfGeoThresholdMs) {
    autoCheckoutReason = "OUT_OF_GEOFENCE";
  } else if (!hasGeofence && boundaryStreakStartMs !== null && boundaryDurationMs >= outOfGeoThresholdMs) {
    autoCheckoutReason = "BOUNDARY_CASE_TIMEOUT";
  } else if (leftWorkStreakStartMs !== null && leftWorkDurationMs >= leftWorkThresholdMs) {
    autoCheckoutReason = "LEFT_WORK_TIMEOUT";
  }

  if (autoCheckoutReason) {
    const checkOutIso = new Date(latestPingMs).toISOString();
    const employee = await EmployeeModel.findByCode(session.employee_code);
    const shift = employee?.shift_id ? await ShiftModel.findById(employee.shift_id) : null;
    const priorWorkedMinutes =
      (Number(session.total_regular_minutes) || 0) +
      (Number(session.total_overtime_minutes) || 0);
    const {
      totalRegularMinutes,
      totalOvertimeMinutes,
      status,
      needsHrReview,
      hrReviewReason,
    } = calculateShiftAttendance(
      session.check_in_time,
      checkOutIso,
      shift,
      priorWorkedMinutes
    );

    await AttendanceModel.updateSessionCheckOut(sessionId, {
      checkOutTime: checkOutIso,
      totalRegularMinutes,
      totalOvertimeMinutes,
      status,
      needsHrReview,
      hrReviewReason,
    });

    const summary = {
      autoCheckedOut: true,
      reason: autoCheckoutReason,
      sessionId,
      checkOutTime: checkOutIso,
      totalRegularMinutes,
      totalOvertimeMinutes,
      status,
      needsHrReview,
      hrReviewReason,
    };

    return res.status(200).json(
      new ApiResponse(
        200,
        summary,
        autoCheckoutReason === "OUT_OF_GEOFENCE"
          ? "Automatically checked out: remained outside approved plant geofence"
          : autoCheckoutReason === "BOUNDARY_CASE_TIMEOUT"
            ? "Automatically checked out: continuous BOUNDARY_CASE timeout reached"
            : "Automatically checked out: continuous LEFT_WORK timeout reached",
        {
          pingsProcessed: formattedPings.length,
          sessionStatus: status,
          autoCheckedOut: true,
          reason: autoCheckoutReason,
        }
      )
    );
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        outOfGeofenceWarning: latestPingOutsideGeofence,
        insideGeofence: latestPingInsideGeofence,
        graceTimerReset: latestGraceTimerReset,
        currentState: latestEffectiveState,
        autoCheckedOut: false,
      },
      latestPingOutsideGeofence
        ? "Ping recorded outside geofence; boundary grace timer active"
        : latestGraceTimerReset
          ? "Employee returned inside geofence; boundary grace timer reset"
          : "Pings processed successfully",
      {
        pingsProcessed: formattedPings.length,
        sessionStatus: "IN_PROGRESS",
        outOfGeofenceWarning: latestPingOutsideGeofence,
        insideGeofence: latestPingInsideGeofence,
        graceTimerReset: latestGraceTimerReset,
        currentState: latestEffectiveState,
        autoCheckedOut: false,
      }
    )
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
  assertValidUuid(sessionId, "sessionId");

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
  const priorWorkedMinutes =
    (Number(session.total_regular_minutes) || 0) +
    (Number(session.total_overtime_minutes) || 0);
  const {
    totalRegularMinutes,
    totalOvertimeMinutes,
    status,
    needsHrReview,
    hrReviewReason,
  } = calculateShiftAttendance(
    session.check_in_time,
    checkOutTime,
    shift,
    priorWorkedMinutes
  );

  const updatedSession = await AttendanceModel.updateSessionCheckOut(sessionId, {
    checkOutTime,
    totalRegularMinutes,
    totalOvertimeMinutes,
    status,
    needsHrReview,
    hrReviewReason,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        checkOutTime: updatedSession.check_out_time,
        totalRegularMinutes: updatedSession.total_regular_minutes,
        totalOvertimeMinutes: updatedSession.total_overtime_minutes,
        status: updatedSession.status,
        needsHrReview: updatedSession.needs_hr_review,
        hrReviewReason: updatedSession.hr_review_reason,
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
  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);
  const queryParams = isAdminOrHr ? [] : [req.employee.employee_code];
  const whereClause = isAdminOrHr ? "" : "WHERE s.employee_code = $1";

  const result = await query(
    `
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
    ${whereClause}
    ORDER BY s.check_in_time DESC
    LIMIT 50
  `,
    queryParams
  );

  const formatted = result.rows.map((row) => ({
    id: row.id,
    employee_code: row.employee_code,
    name: [row.first_name, row.last_name].filter(Boolean).join(" ") || row.employee_code,
    department_code: row.department_code,
    department: row.department_name,
    shift: row.shift || "Standard",
    time: row.check_in_time ? new Date(row.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "—",
    checkInTime: row.check_in_time,
    checkOutTime: row.check_out_time,
    source: row.source === "HARDWARE" ? "Biometric Terminal" : row.source === "MOBILE" ? "Mobile GPS" : "Web Portal",
    terminal: row.source === "HARDWARE" ? "Attendance Terminal" : "Employee Portal",
    status: row.status,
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
  const {
    employeeCode,
    date,
    checkInTime,
    checkOutTime,
    status = "PRESENT",
    source = "WEB",
    needsHrReview = false,
    hrReviewReason = null,
  } = req.body;

  if (!employeeCode || !employeeCode.trim()) {
    throw new ApiError(400, "employeeCode is required");
  }

  const cleanCode = employeeCode.trim();
  const employee = await EmployeeModel.findByEmployeeCode(cleanCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${cleanCode}' not found`);
  }
  if (!Object.values(ATTENDANCE_STATUS).includes(status)) {
    throw new ApiError(400, `status must be one of: ${Object.values(ATTENDANCE_STATUS).join(", ")}`);
  }

  const attendanceDate = date || getPlantISODate(new Date());
  const effectiveCheckIn = checkInTime ? new Date(checkInTime) : new Date();
  const effectiveCheckOut = checkOutTime ? new Date(checkOutTime) : null;
  if (isNaN(effectiveCheckIn.getTime())) {
    throw new ApiError(400, "Invalid checkInTime timestamp");
  }
  if (effectiveCheckOut && isNaN(effectiveCheckOut.getTime())) {
    throw new ApiError(400, "Invalid checkOutTime timestamp");
  }
  if (effectiveCheckOut && effectiveCheckOut < effectiveCheckIn) {
    throw new ApiError(400, "checkOutTime cannot be earlier than checkInTime");
  }

  let totalRegularMinutes = 0;
  let totalOvertimeMinutes = 0;
  let finalStatus = status;
  let finalNeedsReview = Boolean(needsHrReview);
  let finalReviewReason = hrReviewReason || null;
  if (effectiveCheckOut && effectiveCheckIn) {
    const shift = employee.shift_id ? await ShiftModel.findById(employee.shift_id) : null;
    const calculated = calculateShiftAttendance(effectiveCheckIn, effectiveCheckOut, shift);
    totalRegularMinutes = calculated.totalRegularMinutes;
    totalOvertimeMinutes = calculated.totalOvertimeMinutes;
    if (!req.body.status) {
      finalStatus = calculated.status;
      finalNeedsReview = calculated.needsHrReview;
      finalReviewReason = calculated.hrReviewReason;
    }
  }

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
      needs_hr_review,
      hr_review_reason,
      created_at,
      updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
    RETURNING *;
  `;

  try {
    const result = await query(text, [
      employee.employee_code,
      attendanceDate,
      source,
      effectiveCheckIn,
      effectiveCheckOut,
      totalRegularMinutes,
      totalOvertimeMinutes,
      finalStatus,
      finalNeedsReview,
      finalReviewReason,
    ]);

    return res.status(201).json(
      new ApiResponse(201, result.rows[0], "Attendance recorded successfully")
    );
  } catch (error) {
    if (error?.code === "23505" && String(error?.constraint || "").includes("uq_employee_date")) {
      throw new ApiError(
        409,
        `An attendance session already exists for ${employee.employee_code} on ${attendanceDate}. Edit that record instead.`
      );
    }
    throw error;
  }
});

/**
 * @route   PUT /api/v1/attendance/:sessionId
 * @desc    Update existing attendance session by HR/Admin
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const updateAttendanceSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const {
    status,
    checkInTime,
    checkOutTime,
    totalRegularMinutes,
    totalOvertimeMinutes,
    needsHrReview,
    hrReviewReason,
    recalculate = false,
  } = req.body;

  if (!sessionId) {
    throw new ApiError(400, "sessionId parameter is required");
  }
  assertValidUuid(sessionId, "sessionId");
  if (status !== undefined && !Object.values(ATTENDANCE_STATUS).includes(status)) {
    throw new ApiError(400, `status must be one of: ${Object.values(ATTENDANCE_STATUS).join(", ")}`);
  }

  const existing = await AttendanceModel.findById(sessionId);
  if (!existing) {
    throw new ApiError(404, `Attendance session '${sessionId}' not found`);
  }

  const resolvedCheckIn =
    checkInTime !== undefined ? new Date(checkInTime) : new Date(existing.check_in_time);
  const resolvedCheckOut =
    checkOutTime !== undefined
      ? checkOutTime
        ? new Date(checkOutTime)
        : null
      : existing.check_out_time
        ? new Date(existing.check_out_time)
        : null;

  if (isNaN(resolvedCheckIn.getTime())) {
    throw new ApiError(400, "Invalid checkInTime timestamp");
  }
  if (resolvedCheckOut && isNaN(resolvedCheckOut.getTime())) {
    throw new ApiError(400, "Invalid checkOutTime timestamp");
  }
  if (resolvedCheckOut && resolvedCheckOut < resolvedCheckIn) {
    throw new ApiError(400, "checkOutTime cannot be earlier than checkInTime");
  }

  const updates = [];
  const values = [];
  let paramIdx = 1;

  let nextStatus = status;
  let nextRegular = totalRegularMinutes;
  let nextOvertime = totalOvertimeMinutes;
  let nextNeedsReview = needsHrReview;
  let nextReviewReason = hrReviewReason;

  if (recalculate && resolvedCheckOut) {
    const employee = await EmployeeModel.findByCode(existing.employee_code);
    const shift = employee?.shift_id ? await ShiftModel.findById(employee.shift_id) : null;
    const calc = calculateShiftAttendance(resolvedCheckIn, resolvedCheckOut, shift);
    if (nextStatus === undefined) nextStatus = calc.status;
    if (nextRegular === undefined) nextRegular = calc.totalRegularMinutes;
    if (nextOvertime === undefined) nextOvertime = calc.totalOvertimeMinutes;
    if (nextNeedsReview === undefined) nextNeedsReview = calc.needsHrReview;
    if (nextReviewReason === undefined) nextReviewReason = calc.hrReviewReason;
  }

  // If HR explicitly resolved status without keeping needsHrReview=true, clear flag cleanly
  if (
    status !== undefined &&
    status !== "REQUIRES_HR_REVIEW" &&
    needsHrReview === undefined
  ) {
    nextNeedsReview = false;
  }

  if (nextStatus !== undefined) {
    updates.push(`status = $${paramIdx++}`);
    values.push(nextStatus);
  }
  if (checkInTime !== undefined) {
    updates.push(`check_in_time = $${paramIdx++}`);
    values.push(resolvedCheckIn);
  }
  if (checkOutTime !== undefined) {
    updates.push(`check_out_time = $${paramIdx++}`);
    values.push(resolvedCheckOut);
  }
  if (nextRegular !== undefined) {
    updates.push(`total_regular_minutes = $${paramIdx++}`);
    values.push(Math.max(0, Math.round(Number(nextRegular) || 0)));
  }
  if (nextOvertime !== undefined) {
    updates.push(`total_overtime_minutes = $${paramIdx++}`);
    values.push(Math.max(0, Math.round(Number(nextOvertime) || 0)));
  }
  if (nextNeedsReview !== undefined) {
    updates.push(`needs_hr_review = $${paramIdx++}`);
    values.push(Boolean(nextNeedsReview));
  }
  if (nextReviewReason !== undefined) {
    updates.push(`hr_review_reason = $${paramIdx++}`);
    values.push(nextReviewReason ? String(nextReviewReason).trim() : null);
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

export const getLiveAttendanceStatus = asyncHandler(async (req, res) => {
  const [totalResult, departmentsResult] = await Promise.all([
    query(
      `SELECT COUNT(DISTINCT s.employee_code)::int AS "totalActiveEmployees"
       FROM attendance_sessions s
       JOIN employees e ON e.employee_code = s.employee_code
       WHERE e.is_active = TRUE
         AND s.attendance_date = CURRENT_DATE
         AND s.status = 'IN_PROGRESS'
         AND s.check_out_time IS NULL`
    ),
    query(
      `SELECT d.department_code AS "departmentCode",
              COUNT(DISTINCT s.employee_code)::int AS "activeCount"
       FROM departments d
       LEFT JOIN employees e
         ON e.department_code = d.department_code
        AND e.is_active = TRUE
       LEFT JOIN attendance_sessions s
         ON s.employee_code = e.employee_code
        AND s.attendance_date = CURRENT_DATE
        AND s.status = 'IN_PROGRESS'
        AND s.check_out_time IS NULL
       GROUP BY d.department_code, d.name
       ORDER BY d.name`
    ),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        totalActiveEmployees: totalResult.rows[0].totalActiveEmployees,
        departments: departmentsResult.rows,
      },
      "Live attendance status retrieved successfully"
    )
  );
});

export const getAttendanceRecords = asyncHandler(async (req, res) => {
  const {
    startDate,
    endDate,
    departmentCode,
    employeeCode,
    status,
    needsHrReview,
    search,
    sortBy = "attendanceDate",
    sortOrder = "desc",
  } = req.query;
  const format = String(req.query.format || "").toLowerCase();
  const acceptsCsv = String(req.headers.accept || "")
    .split(",")
    .some((value) => value.split(";")[0].trim().toLowerCase() === "text/csv");
  const wantsCsv = format === "csv" || (!format && acceptsCsv);

  if (format && !["json", "csv"].includes(format)) {
    throw new ApiError(400, "format must be either json or csv");
  }

  validateOptionalISODate(startDate, "startDate");
  validateOptionalISODate(endDate, "endDate");
  if (startDate && endDate && startDate > endDate) {
    throw new ApiError(400, "startDate must be on or before endDate");
  }

  const normalizedStatus = status ? String(status).trim().toUpperCase() : "";
  if (
    normalizedStatus &&
    normalizedStatus !== "ALL" &&
    !Object.values(ATTENDANCE_STATUS).includes(normalizedStatus)
  ) {
    throw new ApiError(400, `status must be one of: ${Object.values(ATTENDANCE_STATUS).join(", ")}`);
  }

  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);
  if (!isAdminOrHr && employeeCode && String(employeeCode).trim() !== req.employee.employee_code) {
    throw new ApiError(403, "You can only view your own attendance records");
  }

  await AttendanceModel.closeStaleWebSessions({
    employeeCode: isAdminOrHr ? null : req.employee.employee_code,
  });

  const filters = [];
  const values = [];
  const addFilter = (sql, value) => {
    values.push(value);
    filters.push(sql.replace("?", `$${values.length}`));
  };

  if (startDate) addFilter("s.attendance_date >= ?::date", startDate);
  if (endDate) addFilter("s.attendance_date <= ?::date", endDate);
  if (normalizedStatus && normalizedStatus !== "ALL") {
    addFilter("s.status = ?", normalizedStatus);
  }
  if (needsHrReview === "true" || needsHrReview === true) {
    filters.push("(s.needs_hr_review = TRUE OR s.status = 'REQUIRES_HR_REVIEW')");
  } else if (needsHrReview === "false" || needsHrReview === false) {
    filters.push("s.needs_hr_review = FALSE");
  }

  if (isAdminOrHr) {
    if (departmentCode) addFilter("e.department_code = ?", String(departmentCode).trim());
    if (employeeCode) addFilter("s.employee_code = ?", String(employeeCode).trim());
    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[\\%_]/g, "\\$&");
      const term = `%${escaped}%`;
      values.push(term);
      const idx = `$${values.length}`;
      filters.push(
        `(s.employee_code ILIKE ${idx} ESCAPE '\\' OR e.first_name ILIKE ${idx} ESCAPE '\\' OR e.last_name ILIKE ${idx} ESCAPE '\\' OR CONCAT(e.first_name, ' ', e.last_name) ILIKE ${idx} ESCAPE '\\' OR COALESCE(e.department_code, '') ILIKE ${idx} ESCAPE '\\')`
      );
    }
  } else {
    addFilter("s.employee_code = ?", req.employee.employee_code);
  }

  const sortColumnMap = {
    attendanceDate: "s.attendance_date",
    employeeName: "e.first_name",
    employeeCode: "s.employee_code",
    departmentCode: "e.department_code",
    checkInTime: "s.check_in_time",
    checkOutTime: "s.check_out_time",
    totalRegularMinutes: "s.total_regular_minutes",
    totalOvertimeMinutes: "s.total_overtime_minutes",
    status: "s.status",
    source: "s.source",
    needsHrReview: "s.needs_hr_review",
  };
  const sortExpr = sortColumnMap[sortBy] || "s.attendance_date";
  const sortDir = String(sortOrder).toLowerCase() === "asc" ? "ASC" : "DESC";
  const orderByClause =
    sortExpr === "s.attendance_date"
      ? `ORDER BY s.attendance_date ${sortDir}, s.check_in_time ${sortDir}`
      : `ORDER BY ${sortExpr} ${sortDir} NULLS LAST, s.attendance_date DESC, s.check_in_time DESC`;

  const fromClause = `
    FROM attendance_sessions s
    JOIN employees e ON e.employee_code = s.employee_code
    LEFT JOIN departments d ON d.department_code = e.department_code
    LEFT JOIN shifts sh ON sh.id = e.shift_id
  `;
  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const selectClause = `
    SELECT s.id AS "sessionId",
           s.employee_code AS "employeeCode",
           e.first_name AS "firstName",
           e.last_name AS "lastName",
           e.department_code AS "departmentCode",
           d.name AS "departmentName",
           sh.shift_name AS "shiftName",
           sh.scheduled_duration_minutes AS "scheduledDurationMinutes",
           TO_CHAR(s.attendance_date, 'YYYY-MM-DD') AS "attendanceDate",
           s.source,
           s.check_in_time AS "checkInTime",
           s.check_out_time AS "checkOutTime",
           s.total_regular_minutes AS "totalRegularMinutes",
           s.total_overtime_minutes AS "totalOvertimeMinutes",
           s.status,
           s.needs_hr_review AS "needsHrReview",
           s.hr_review_reason AS "hrReviewReason",
           s.resume_count AS "resumeCount"
    ${fromClause}
    ${whereClause}
    ${orderByClause}
  `;

  if (wantsCsv) {
    const result = await query(selectClause, values);
    const headers = [
      "sessionId",
      "employeeCode",
      "firstName",
      "lastName",
      "departmentCode",
      "shiftName",
      "attendanceDate",
      "source",
      "checkInTime",
      "checkOutTime",
      "totalRegularMinutes",
      "totalOvertimeMinutes",
      "status",
      "needsHrReview",
      "hrReviewReason",
      "resumeCount",
    ];
    const csvRows = [
      headers.join(","),
      ...result.rows.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(",")),
    ];
    res
      .status(200)
      .type("text/csv")
      .attachment("attendance-records.csv")
      .send(csvRows.join("\r\n"));
    return;
  }

  const page = parsePositiveInteger(req.query.page, "page", 1);
  const limit = Math.min(parsePositiveInteger(req.query.limit, "limit", 50), 100);
  const [countResult, reviewCountResult] = await Promise.all([
    query(`SELECT COUNT(*)::int AS "totalRecords" ${fromClause} ${whereClause}`, values),
    isAdminOrHr
      ? query(
          `SELECT COUNT(*)::int AS "flaggedCount"
           FROM attendance_sessions s
           WHERE s.needs_hr_review = TRUE OR s.status = 'REQUIRES_HR_REVIEW'`
        )
      : Promise.resolve({ rows: [{ flaggedCount: 0 }] }),
  ]);
  const totalRecords = countResult.rows[0].totalRecords;
  const totalPages = Math.ceil(totalRecords / limit);
  const paginatedValues = [...values, limit, (page - 1) * limit];
  const dataResult = await query(
    `${selectClause} LIMIT $${paginatedValues.length - 1} OFFSET $${paginatedValues.length}`,
    paginatedValues
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      dataResult.rows,
      "Attendance records retrieved successfully",
      {
        flaggedCount: reviewCountResult.rows[0]?.flaggedCount || 0,
        pagination: {
          totalRecords,
          currentPage: page,
          totalPages,
        },
      }
    )
  );
});

export const getEmployeeLeaves = asyncHandler(async (req, res) => {
  const { startDate, endDate, employeeCode, status } = req.query;
  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);
  if (!isAdminOrHr && employeeCode && String(employeeCode).trim() !== req.employee.employee_code) {
    throw new ApiError(403, "You can only view your own leave records");
  }

  validateOptionalISODate(startDate, "startDate");
  validateOptionalISODate(endDate, "endDate");
  if (startDate && endDate && startDate > endDate) {
    throw new ApiError(400, "startDate must be on or before endDate");
  }

  const normalizedStatus = status ? String(status).trim().toUpperCase() : "";
  if (normalizedStatus && !["PENDING", "APPROVED", "REJECTED"].includes(normalizedStatus)) {
    throw new ApiError(400, "status must be one of: PENDING, APPROVED, REJECTED");
  }

  const filters = [];
  const values = [];
  if (startDate) {
    values.push(startDate);
    filters.push(`l.end_date >= $${values.length}::date`);
  }
  if (endDate) {
    values.push(endDate);
    filters.push(`l.start_date <= $${values.length}::date`);
  }
  if (normalizedStatus) {
    values.push(normalizedStatus);
    filters.push(`l.status = $${values.length}::leave_status_enum`);
  }
  if (isAdminOrHr) {
    if (employeeCode) {
      values.push(String(employeeCode).trim());
      filters.push(`l.employee_code = $${values.length}`);
    }
  } else {
    values.push(req.employee.employee_code);
    filters.push(`l.employee_code = $${values.length}`);
  }

  const fromClause = `
    FROM employee_leaves l
    JOIN employees e ON e.employee_code = l.employee_code
    LEFT JOIN (
      SELECT employee_code,
             COALESCE(SUM(end_date - start_date + 1), 0)::int AS paid_leaves_taken_days,
             COUNT(*)::int AS paid_leave_requests_count
      FROM employee_leaves
      WHERE status = 'APPROVED'
        AND leave_type::text <> 'UNPAID'
        AND EXTRACT(YEAR FROM start_date) = EXTRACT(YEAR FROM CURRENT_DATE)
      GROUP BY employee_code
    ) plt ON plt.employee_code = l.employee_code
  `;
  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const page = parsePositiveInteger(req.query.page, "page", 1);
  const limit = Math.min(parsePositiveInteger(req.query.limit, "limit", 50), 100);
  const countResult = await query(
    `SELECT COUNT(*)::int AS "totalRecords" ${fromClause} ${whereClause}`,
    values
  );
  const totalRecords = countResult.rows[0].totalRecords;
  const totalPages = Math.ceil(totalRecords / limit);
  const paginatedValues = [...values, limit, (page - 1) * limit];
  const leaveResult = await query(
    `SELECT l.id,
            l.employee_code AS "employeeCode",
            e.first_name AS "firstName",
            e.last_name AS "lastName",
            e.department_code AS "departmentCode",
            TO_CHAR(l.start_date, 'YYYY-MM-DD') AS "startDate",
            TO_CHAR(l.end_date, 'YYYY-MM-DD') AS "endDate",
            l.leave_type AS "leaveType",
            l.status,
            l.reason,
            l.reviewed_by AS "reviewedBy",
            l.review_note AS "reviewNote",
            l.reviewed_at AS "reviewedAt",
            l.created_at AS "createdAt",
            COALESCE(plt.paid_leaves_taken_days, 0)::int AS "paidLeavesTaken",
            COALESCE(plt.paid_leave_requests_count, 0)::int AS "paidLeaveRequestsCount"
     ${fromClause}
     ${whereClause}
     ORDER BY CASE WHEN l.status = 'PENDING' THEN 0 ELSE 1 END,
              l.start_date DESC,
              e.last_name,
              e.first_name
     LIMIT $${paginatedValues.length - 1} OFFSET $${paginatedValues.length}`,
    paginatedValues
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      leaveResult.rows,
      "Employee leave records retrieved successfully",
      {
        pagination: {
          totalRecords,
          currentPage: page,
          totalPages,
        },
      }
    )
  );
});

export const createEmployeeLeave = asyncHandler(async (req, res) => {
  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);
  const requestedCode = typeof req.body.employeeCode === "string"
    ? req.body.employeeCode.trim()
    : "";
  const employeeCode = isAdminOrHr ? requestedCode : (requestedCode || req.employee.employee_code);
  const { startDate, endDate } = req.body;
  const leaveType = typeof req.body.leaveType === "string"
    ? req.body.leaveType.trim().toUpperCase()
    : "";
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : null;
  const validLeaveTypes = ["SICK", "ANNUAL", "CASUAL", "UNPAID"];

  if (!employeeCode) throw new ApiError(400, "employeeCode is required");
  if (!isAdminOrHr && employeeCode !== req.employee.employee_code) {
    throw new ApiError(403, "You can only request leave for your own account");
  }
  validateOptionalISODate(startDate, "startDate", true);
  validateOptionalISODate(endDate, "endDate", true);
  if (startDate > endDate) {
    throw new ApiError(400, "startDate must be on or before endDate");
  }
  if (!validLeaveTypes.includes(leaveType)) {
    throw new ApiError(400, `leaveType must be one of: ${validLeaveTypes.join(", ")}`);
  }

  // Employees submit PENDING requests for HR review; HR/Admin direct calendar entries default to APPROVED
  const requestedStatus =
    isAdminOrHr && req.body.status ? String(req.body.status).trim().toUpperCase() : null;
  const initialStatus = isAdminOrHr
    ? (requestedStatus === "PENDING" ? "PENDING" : "APPROVED")
    : "PENDING";

  const client = await getClient();
  try {
    await client.query("BEGIN");
    const employeeResult = await client.query(
      "SELECT employee_code FROM employees WHERE employee_code = $1 FOR KEY SHARE",
      [employeeCode]
    );
    if (employeeResult.rowCount === 0) {
      throw new ApiError(404, `Employee '${employeeCode}' was not found`);
    }

    const overlapResult = await client.query(
      `SELECT id
       FROM employee_leaves
       WHERE employee_code = $1
         AND status <> 'REJECTED'
         AND start_date <= $3::date
         AND end_date >= $2::date
       LIMIT 1`,
      [employeeCode, startDate, endDate]
    );
    if (overlapResult.rowCount > 0) {
      throw new ApiError(409, "This leave overlaps an existing leave record");
    }

    const leaveResult = await client.query(
      `INSERT INTO employee_leaves (
         employee_code, start_date, end_date, leave_type, status, reason,
         reviewed_by, reviewed_at
       )
       VALUES (
         $1, $2::date, $3::date, $4::leave_type_enum, $5::leave_status_enum, $6,
         $7, CASE WHEN $5 = 'APPROVED' THEN NOW() ELSE NULL END
       )
       RETURNING id,
                 employee_code AS "employeeCode",
                 TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
                 TO_CHAR(end_date, 'YYYY-MM-DD') AS "endDate",
                 leave_type AS "leaveType",
                 status,
                 reason,
                 reviewed_by AS "reviewedBy",
                 review_note AS "reviewNote",
                 reviewed_at AS "reviewedAt",
                 created_at AS "createdAt"`,
      [
        employeeCode,
        startDate,
        endDate,
        leaveType,
        initialStatus,
        reason,
        initialStatus === "APPROVED" ? req.employee.employee_code : null,
      ]
    );

    let attendanceSessionsUpdated = 0;
    if (initialStatus === "APPROVED") {
      const attendanceResult = await client.query(
        `UPDATE attendance_sessions
         SET status = 'ON_LEAVE', updated_at = NOW()
         WHERE employee_code = $1
           AND attendance_date BETWEEN $2::date AND $3::date
           AND status = 'ABSENT'`,
        [employeeCode, startDate, endDate]
      );
      attendanceSessionsUpdated = attendanceResult.rowCount;
    }

    await client.query("COMMIT");

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          ...leaveResult.rows[0],
          attendanceSessionsUpdated,
        },
        initialStatus === "PENDING"
          ? "Leave request submitted for HR review"
          : "Leave recorded successfully"
      )
    );
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Failed to roll back employee leave transaction:", rollbackError);
    }
    if (error.code === "23505") {
      throw new ApiError(409, "A leave record already exists for this employee and date range");
    }
    throw error;
  } finally {
    client.release();
  }
});

/**
 * @route   PATCH /api/v1/attendance/leaves/:leaveId/review
 * @desc    Accept (APPROVED) or Reject (REJECTED) a pending employee leave request
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const reviewEmployeeLeave = asyncHandler(async (req, res) => {
  const { leaveId } = req.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leaveId || "")) {
    throw new ApiError(400, "leaveId must be a valid UUID");
  }

  const nextStatus = typeof req.body.status === "string"
    ? req.body.status.trim().toUpperCase()
    : "";
  if (!["APPROVED", "REJECTED"].includes(nextStatus)) {
    throw new ApiError(400, "status must be either 'APPROVED' or 'REJECTED'");
  }
  const reviewNote = typeof req.body.reviewNote === "string"
    ? req.body.reviewNote.trim() || null
    : null;

  const client = await getClient();
  try {
    await client.query("BEGIN");
    const existingResult = await client.query(
      `SELECT id, employee_code, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date, status
       FROM employee_leaves
       WHERE id = $1
       FOR UPDATE`,
      [leaveId]
    );
    if (existingResult.rowCount === 0) {
      throw new ApiError(404, "Leave request not found");
    }
    const existing = existingResult.rows[0];
    if (existing.status !== "PENDING") {
      throw new ApiError(409, `Leave request has already been ${existing.status.toLowerCase()}`);
    }

    const updatedResult = await client.query(
      `UPDATE employee_leaves
       SET status = $1::leave_status_enum,
           reviewed_by = $2,
           review_note = $3,
           reviewed_at = NOW()
       WHERE id = $4
       RETURNING id,
                 employee_code AS "employeeCode",
                 TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
                 TO_CHAR(end_date, 'YYYY-MM-DD') AS "endDate",
                 leave_type AS "leaveType",
                 status,
                 reason,
                 reviewed_by AS "reviewedBy",
                 review_note AS "reviewNote",
                 reviewed_at AS "reviewedAt",
                 created_at AS "createdAt"`,
      [nextStatus, req.employee.employee_code, reviewNote, leaveId]
    );

    let attendanceSessionsUpdated = 0;
    if (nextStatus === "APPROVED") {
      const attendanceResult = await client.query(
        `UPDATE attendance_sessions
         SET status = 'ON_LEAVE', updated_at = NOW()
         WHERE employee_code = $1
           AND attendance_date BETWEEN $2::date AND $3::date
           AND status = 'ABSENT'`,
        [existing.employee_code, existing.start_date, existing.end_date]
      );
      attendanceSessionsUpdated = attendanceResult.rowCount;
    }

    await client.query("COMMIT");

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          ...updatedResult.rows[0],
          attendanceSessionsUpdated,
        },
        `Leave request ${nextStatus.toLowerCase()} successfully`
      )
    );
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Failed to roll back leave review transaction:", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
});

/**
 * @route   DELETE /api/v1/attendance/leaves/:leaveId
 * @desc    Cancel a pending leave request (Employee own request or HR/Admin)
 * @access  Private (Owner when PENDING, or SUPER_ADMIN / HR_MANAGER)
 */
export const deleteEmployeeLeave = asyncHandler(async (req, res) => {
  const { leaveId } = req.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leaveId || "")) {
    throw new ApiError(400, "leaveId must be a valid UUID");
  }

  const existing = await query(
    `SELECT id, employee_code, status FROM employee_leaves WHERE id = $1`,
    [leaveId]
  );
  if (existing.rowCount === 0) {
    throw new ApiError(404, "Leave request not found");
  }

  const leave = existing.rows[0];
  const isAdminOrHr = ["SUPER_ADMIN", "HR_MANAGER"].includes(req.employee?.role);
  if (!isAdminOrHr && leave.employee_code !== req.employee.employee_code) {
    throw new ApiError(403, "You can only cancel your own leave requests");
  }
  if (!isAdminOrHr && leave.status !== "PENDING") {
    throw new ApiError(409, "Only pending leave requests can be cancelled");
  }

  await query(`DELETE FROM employee_leaves WHERE id = $1`, [leaveId]);

  return res.status(200).json(
    new ApiResponse(200, { id: leaveId }, "Leave request cancelled successfully")
  );
});

function validateOptionalISODate(value, label, required = false) {
  if ((value === undefined || value === "") && !required) return;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime()) ||
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) !== value
  ) {
    throw new ApiError(400, `${label} must be a valid YYYY-MM-DD date`);
  }
}

function parsePositiveInteger(value, label, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw new ApiError(400, `${label} must be a positive integer`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new ApiError(400, `${label} must be a positive integer`);
  }
  return parsed;
}

function escapeCsvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}
