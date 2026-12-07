import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { AttendanceModel } from "../models/attendance.model.js";
import { EmployeeModel } from "../models/employee.model.js";
import { DepartmentModel } from "../models/department.model.js";
import { ShiftModel } from "../models/shift.model.js";
import { SettingsModel } from "../models/settings.model.js";
import { getClient, query } from "../db/index.js";
import { extractBiometricVector, vectorToPgString } from "../utils/biometrics.js";
import {
  truncateEarlyArrival,
  calculateShiftAttendance,
  isIpAllowed,
  isWifiAllowed,
  isWithinGeofence,
} from "../utils/attendance.js";
import { ATTENDANCE_STATUS, TRACKING_STATES } from "../constant.js";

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
  const { employeeCode, date, checkInTime, checkOutTime, status = "PRESENT", source = "WEB" } = req.body;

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

  const attendanceDate = date || new Date().toISOString().slice(0, 10);
  const effectiveCheckIn = checkInTime ? new Date(checkInTime) : new Date();
  const effectiveCheckOut = checkOutTime ? new Date(checkOutTime) : null;

  let totalRegularMinutes = 0;
  let totalOvertimeMinutes = 0;
  if (effectiveCheckOut && effectiveCheckIn) {
    const elapsedMinutes = Math.max(0, Math.round((effectiveCheckOut.getTime() - effectiveCheckIn.getTime()) / 60000));
    totalRegularMinutes = Math.min(elapsedMinutes, 480);
    totalOvertimeMinutes = Math.max(0, elapsedMinutes - 480);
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
      created_at,
      updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
    RETURNING *;
  `;

  const result = await query(text, [
    employee.employee_code,
    attendanceDate,
    source,
    effectiveCheckIn,
    effectiveCheckOut,
    totalRegularMinutes,
    totalOvertimeMinutes,
    status,
  ]);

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
  if (status !== undefined && !Object.values(ATTENDANCE_STATUS).includes(status)) {
    throw new ApiError(400, `status must be one of: ${Object.values(ATTENDANCE_STATUS).join(", ")}`);
  }

  const updates = [];
  const values = [];
  let paramIdx = 1;

  if (status !== undefined) {
    updates.push(`status = $${paramIdx++}`);
    values.push(status);
  }
  if (checkInTime !== undefined) {
    updates.push(`check_in_time = $${paramIdx++}`);
    values.push(new Date(checkInTime));
  }
  if (checkOutTime !== undefined) {
    updates.push(`check_out_time = $${paramIdx++}`);
    values.push(checkOutTime ? new Date(checkOutTime) : null);
  }
  if (totalRegularMinutes !== undefined) {
    updates.push(`total_regular_minutes = $${paramIdx++}`);
    values.push(Number(totalRegularMinutes));
  }
  if (totalOvertimeMinutes !== undefined) {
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
  if (result.rows.length === 0) {
    throw new ApiError(404, `Attendance session '${sessionId}' not found`);
  }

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

  const filters = [];
  const values = [];
  const addFilter = (sql, value) => {
    values.push(value);
    filters.push(sql.replace("?", `$${values.length}`));
  };

  if (startDate) addFilter("s.attendance_date >= ?::date", startDate);
  if (endDate) addFilter("s.attendance_date <= ?::date", endDate);
  if (departmentCode) addFilter("e.department_code = ?", String(departmentCode).trim());
  if (employeeCode) addFilter("s.employee_code = ?", String(employeeCode).trim());

  const fromClause = `
    FROM attendance_sessions s
    JOIN employees e ON e.employee_code = s.employee_code
    LEFT JOIN departments d ON d.department_code = e.department_code
  `;
  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const selectClause = `
    SELECT s.id AS "sessionId",
           s.employee_code AS "employeeCode",
           e.first_name AS "firstName",
           e.last_name AS "lastName",
           e.department_code AS "departmentCode",
           TO_CHAR(s.attendance_date, 'YYYY-MM-DD') AS "attendanceDate",
           s.check_in_time AS "checkInTime",
           s.check_out_time AS "checkOutTime",
           s.total_regular_minutes AS "totalRegularMinutes",
           s.total_overtime_minutes AS "totalOvertimeMinutes",
           s.status
    ${fromClause}
    ${whereClause}
    ORDER BY s.attendance_date DESC, s.check_in_time DESC
  `;

  if (wantsCsv) {
    const result = await query(selectClause, values);
    const headers = [
      "sessionId",
      "employeeCode",
      "firstName",
      "lastName",
      "departmentCode",
      "attendanceDate",
      "checkInTime",
      "checkOutTime",
      "totalRegularMinutes",
      "totalOvertimeMinutes",
      "status",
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
  const countResult = await query(
    `SELECT COUNT(*)::int AS "totalRecords" ${fromClause} ${whereClause}`,
    values
  );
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
  const { startDate, endDate, employeeCode } = req.query;
  validateOptionalISODate(startDate, "startDate");
  validateOptionalISODate(endDate, "endDate");
  if (startDate && endDate && startDate > endDate) {
    throw new ApiError(400, "startDate must be on or before endDate");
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
  if (employeeCode) {
    values.push(employeeCode);
    filters.push(`l.employee_code = $${values.length}`);
  }

  const fromClause = `
    FROM employee_leaves l
    JOIN employees e ON e.employee_code = l.employee_code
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
            l.created_at AS "createdAt"
     ${fromClause}
     ${whereClause}
     ORDER BY l.start_date, e.last_name, e.first_name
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
  const employeeCode = typeof req.body.employeeCode === "string"
    ? req.body.employeeCode.trim()
    : "";
  const { startDate, endDate } = req.body;
  const leaveType = typeof req.body.leaveType === "string"
    ? req.body.leaveType.trim().toUpperCase()
    : "";
  const validLeaveTypes = ["SICK", "ANNUAL", "CASUAL", "UNPAID"];

  if (!employeeCode) throw new ApiError(400, "employeeCode is required");
  validateOptionalISODate(startDate, "startDate", true);
  validateOptionalISODate(endDate, "endDate", true);
  if (startDate > endDate) {
    throw new ApiError(400, "startDate must be on or before endDate");
  }
  if (!validLeaveTypes.includes(leaveType)) {
    throw new ApiError(400, `leaveType must be one of: ${validLeaveTypes.join(", ")}`);
  }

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
         AND start_date <= $3::date
         AND end_date >= $2::date
       LIMIT 1`,
      [employeeCode, startDate, endDate]
    );
    if (overlapResult.rowCount > 0) {
      throw new ApiError(409, "This leave overlaps an existing leave record");
    }

    const leaveResult = await client.query(
      `INSERT INTO employee_leaves (employee_code, start_date, end_date, leave_type)
       VALUES ($1, $2::date, $3::date, $4::leave_type_enum)
       RETURNING id,
                 employee_code AS "employeeCode",
                 TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
                 TO_CHAR(end_date, 'YYYY-MM-DD') AS "endDate",
                 leave_type AS "leaveType"`,
      [employeeCode, startDate, endDate, leaveType]
    );
    const attendanceResult = await client.query(
      `UPDATE attendance_sessions
       SET status = 'ON_LEAVE', updated_at = NOW()
       WHERE employee_code = $1
         AND attendance_date BETWEEN $2::date AND $3::date
         AND status = 'ABSENT'`,
      [employeeCode, startDate, endDate]
    );
    await client.query("COMMIT");

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          ...leaveResult.rows[0],
          attendanceSessionsUpdated: attendanceResult.rowCount,
        },
        "Leave recorded successfully"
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
