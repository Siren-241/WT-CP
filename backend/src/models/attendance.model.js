import { query } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { calculateShiftAttendance, getPlantISODate } from "../utils/attendance.js";

export class AttendanceModel {
  /**
   * Find an active (IN_PROGRESS, check_out_time IS NULL) session for an employee
   * filtered by one or more source types.
   * @param {string} employeeCode
   * @param {string[]} [sources] - e.g. ['WEB', 'MOBILE'] for channel collision checks
   * @returns {Promise<Object|null>}
   */
  static async findActiveSessionByEmployee(employeeCode, sources = []) {
    const sourceList = Array.isArray(sources) && sources.length > 0 ? sources : null;
    const text = `
      SELECT 
        id,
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
        resume_count
      FROM attendance_sessions
      WHERE employee_code = $1 
        AND status = 'IN_PROGRESS' 
        AND check_out_time IS NULL
        AND ($2::text[] IS NULL OR source::text = ANY($2::text[]))
      ORDER BY check_in_time DESC
      LIMIT 1;
    `;

    const result = await query(text, [employeeCode, sourceList]);
    return result.rows[0] || null;
  }

  /**
   * Find an open session within the previous N hours for an employee relative to reference time.
   * Used for night shift handling where shifts span across midnight.
   * @param {string} employeeCode
   * @param {number} [hours=14]
   * @param {Date|string} [referenceTime=new Date()]
   * @returns {Promise<Object|null>}
   */
  static async findOpenSessionWithinHours(employeeCode, hours = 14, referenceTime = new Date()) {
    const refIso = referenceTime instanceof Date ? referenceTime.toISOString() : new Date(referenceTime).toISOString();
    const safeHours = Math.max(1, Math.round(Number(hours) || 14));
    const text = `
      SELECT 
        id,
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
        resume_count
      FROM attendance_sessions
      WHERE employee_code = $1 
        AND status = 'IN_PROGRESS' 
        AND check_out_time IS NULL
        AND check_in_time >= ($2::timestamptz - ($3::int * INTERVAL '1 hour'))
        AND check_in_time <= $2::timestamptz
      ORDER BY check_in_time DESC
      LIMIT 1;
    `;

    const result = await query(text, [employeeCode, refIso, safeHours]);
    return result.rows[0] || null;
  }

  /**
   * Find a recently created session within N minutes for debouncing.
   * @param {string} employeeCode
   * @param {number} [minutes=5]
   * @returns {Promise<Object|null>}
   */
  static async findRecentPunchSession(employeeCode, minutes = 5) {
    const safeMinutes = Math.max(1, Math.round(Number(minutes) || 5));
    const text = `
      SELECT 
        id,
        employee_code,
        attendance_date,
        source,
        check_in_time,
        status
      FROM attendance_sessions
      WHERE employee_code = $1
        AND source = 'HARDWARE'
        AND (
          created_at >= NOW() - ($2::int * INTERVAL '1 minute')
          OR updated_at >= NOW() - ($2::int * INTERVAL '1 minute')
        )
      ORDER BY updated_at DESC
      LIMIT 1;
    `;

    const result = await query(text, [employeeCode, safeMinutes]);
    return result.rows[0] || null;
  }

  /**
   * Create a new attendance session.
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  static async createSession({ employeeCode, attendanceDate, source, checkInTime, status = "IN_PROGRESS" }) {
    const text = `
      INSERT INTO attendance_sessions (
        employee_code,
        attendance_date,
        source,
        check_in_time,
        status,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
      RETURNING 
        id,
        employee_code,
        attendance_date,
        source,
        check_in_time,
        check_out_time,
        total_regular_minutes,
        total_overtime_minutes,
        status,
        created_at;
    `;

    const values = [employeeCode, attendanceDate, source, checkInTime, status];
    try {
      const result = await query(text, values);
      return result.rows[0];
    } catch (error) {
      if (error?.code === "23505" && String(error?.constraint || "").includes("uq_employee_date")) {
        throw new ApiError(
          409,
          `An attendance record already exists for ${attendanceDate}. Duplicate same-day check-in is not allowed.`
        );
      }
      throw error;
    }
  }

  /**
   * Update session with check-out data, computed hours, and HR review flags.
   * @param {string} sessionId
   * @param {Object} data
   * @returns {Promise<Object|null>}
   */
  static async updateSessionCheckOut(
    sessionId,
    {
      checkOutTime,
      totalRegularMinutes,
      totalOvertimeMinutes,
      status,
      needsHrReview = false,
      hrReviewReason = null,
    }
  ) {
    const text = `
      UPDATE attendance_sessions
      SET 
        check_out_time = $1,
        total_regular_minutes = $2,
        total_overtime_minutes = $3,
        status = $4,
        needs_hr_review = $5,
        hr_review_reason = $6,
        updated_at = NOW()
      WHERE id = $7
      RETURNING 
        id,
        employee_code,
        check_in_time,
        check_out_time,
        total_regular_minutes,
        total_overtime_minutes,
        status,
        needs_hr_review,
        hr_review_reason,
        resume_count;
    `;

    const values = [
      checkOutTime,
      totalRegularMinutes,
      totalOvertimeMinutes,
      status,
      Boolean(needsHrReview),
      hrReviewReason || null,
      sessionId,
    ];
    const result = await query(text, values);
    return result.rows[0] || null;
  }

  /**
   * Re-open a checked-out attendance session on the same plant date when an employee
   * returns (e.g. after stepping out for company work), preserving accumulated minutes.
   * @param {string} sessionId
   * @param {Object} data
   * @returns {Promise<Object|null>}
   */
  static async resumeSession(sessionId, { checkInTime, source, priorRegularMinutes = 0 }) {
    const text = `
      UPDATE attendance_sessions
      SET
        check_in_time = $1,
        check_out_time = NULL,
        source = $2,
        total_regular_minutes = $3,
        total_overtime_minutes = 0,
        status = 'IN_PROGRESS',
        needs_hr_review = FALSE,
        hr_review_reason = NULL,
        resume_count = COALESCE(resume_count, 0) + 1,
        updated_at = NOW()
      WHERE id = $4
      RETURNING
        id,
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
        resume_count;
    `;
    const result = await query(text, [
      checkInTime,
      source,
      Math.max(0, Math.round(Number(priorRegularMinutes) || 0)),
      sessionId,
    ]);
    return result.rows[0] || null;
  }

  /**
   * Find an attendance session by ID.
   * @param {string} sessionId
   * @returns {Promise<Object|null>}
   */
  static async findById(sessionId) {
    const text = `
      SELECT 
        s.id,
        s.employee_code,
        s.attendance_date,
        s.source,
        s.check_in_time,
        s.check_out_time,
        s.total_regular_minutes,
        s.total_overtime_minutes,
        s.status,
        s.needs_hr_review,
        s.hr_review_reason,
        s.resume_count,
        s.created_at,
        s.updated_at
      FROM attendance_sessions s
      WHERE s.id = $1;
    `;

    const result = await query(text, [sessionId]);
    return result.rows[0] || null;
  }

  /**
   * Batch insert attendance pings.
   * @param {Array<Object>} pings - Array of ping objects
   * @returns {Promise<number>} - Number of pings inserted
   */
  static async insertPings(pings) {
    if (!pings || pings.length === 0) return 0;

    const placeholders = [];
    const values = [];
    let paramIndex = 1;

    for (const ping of pings) {
      placeholders.push(
        `($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`
      );
      values.push(
        ping.sessionId,
        ping.employeeCode,
        ping.recordedAt,
        ping.clientIp,
        ping.wifiBssid || null,
        ping.wifiSsid || null,
        ping.locationLat || null,
        ping.locationLng || null
      );
    }

    const text = `
      INSERT INTO attendance_pings (
        session_id,
        employee_code,
        recorded_at,
        client_ip,
        wifi_bssid,
        wifi_ssid,
        location_lat,
        location_lng,
        state
      ) VALUES ${placeholders.map((p) => p.replace(/\)$/, ", 'WORKING')")).join(", ")}
      RETURNING id;
    `;

    const result = await query(text, values);
    return result.rowCount;
  }

  /**
   * Batch insert attendance pings with state included.
   * @param {Array<Object>} pings
   * @returns {Promise<number>}
   */
  static async insertPingsWithState(pings) {
    if (!pings || pings.length === 0) return 0;

    const placeholders = [];
    const values = [];
    let paramIndex = 1;

    for (const ping of pings) {
      placeholders.push(
        `($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`
      );
      values.push(
        ping.sessionId,
        ping.employeeCode,
        ping.recordedAt,
        ping.clientIp,
        ping.wifiBssid || null,
        ping.wifiSsid || null,
        ping.locationLat || null,
        ping.locationLng || null,
        ping.state || "WORKING"
      );
    }

    const text = `
      INSERT INTO attendance_pings (
        session_id,
        employee_code,
        recorded_at,
        client_ip,
        wifi_bssid,
        wifi_ssid,
        location_lat,
        location_lng,
        state
      ) VALUES ${placeholders.join(", ")}
      RETURNING id;
    `;

    const result = await query(text, values);
    return result.rowCount;
  }

  /**
   * Find any existing attendance session for an employee on a specific plant date.
   * @param {string} employeeCode
   * @param {string} attendanceDate - YYYY-MM-DD
   * @returns {Promise<Object|null>}
   */
  static async findSessionByEmployeeAndDate(employeeCode, attendanceDate) {
    const text = `
      SELECT id, employee_code, attendance_date, source, status,
             check_in_time, check_out_time, total_regular_minutes, total_overtime_minutes,
             needs_hr_review, hr_review_reason, resume_count
      FROM attendance_sessions
      WHERE employee_code = $1
        AND attendance_date = $2::date
      ORDER BY check_in_time DESC
      LIMIT 1;
    `;
    const result = await query(text, [employeeCode, attendanceDate]);
    return result.rows[0] || null;
  }

  /**
   * Find any existing non-active attendance record (PRESENT, HALF_DAY, ON_LEAVE,
   * REQUIRES_HR_REVIEW, ABSENT) for the same employee on a specific plant date.
   * @param {string} employeeCode
   * @param {string} attendanceDate - YYYY-MM-DD
   * @returns {Promise<Object|null>}
   */
  static async findTodayCompletedSession(employeeCode, attendanceDate) {
    const text = `
      SELECT id, employee_code, attendance_date, source, status,
             check_in_time, check_out_time, total_regular_minutes, total_overtime_minutes,
             needs_hr_review, hr_review_reason, resume_count
      FROM attendance_sessions
      WHERE employee_code = $1
        AND attendance_date = $2::date
        AND status IN ('PRESENT', 'HALF_DAY', 'ON_LEAVE', 'REQUIRES_HR_REVIEW', 'ABSENT')
      ORDER BY check_in_time DESC
      LIMIT 1;
    `;
    const result = await query(text, [employeeCode, attendanceDate]);
    return result.rows[0] || null;
  }

  /**
   * Check whether the employee has an APPROVED leave covering the given date.
   * @param {string} employeeCode
   * @param {string} attendanceDate - YYYY-MM-DD
   * @returns {Promise<Object|null>}
   */
  static async hasApprovedLeaveOnDate(employeeCode, attendanceDate) {
    const text = `
      SELECT id, leave_type, start_date, end_date
      FROM employee_leaves
      WHERE employee_code = $1
        AND status = 'APPROVED'
        AND start_date <= $2::date
        AND end_date >= $2::date
      LIMIT 1;
    `;
    const result = await query(text, [employeeCode, attendanceDate]);
    return result.rows[0] || null;
  }

  /**
   * Fetch ordered location/state pings recorded for a session.
   * @param {string} sessionId
   * @returns {Promise<Array<Object>>}
   */
  static async getSessionPings(sessionId) {
    const text = `
      SELECT id, recorded_at, location_lat, location_lng, state
      FROM attendance_pings
      WHERE session_id = $1
      ORDER BY recorded_at ASC;
    `;
    const result = await query(text, [sessionId]);
    return result.rows;
  }

  /**
   * Auto-close orphaned WEB/MOBILE IN_PROGRESS sessions from earlier dates or where
   * no heartbeat ping has been received within `staleMinutes` (default 15m).
   * Closes at last verified activity timestamp so downtime/logged-out gaps are never counted.
   * @param {{ employeeCode?: string|null, staleMinutes?: number }} [options]
   * @returns {Promise<number>}
   */
  static async closeStaleWebSessions({ employeeCode = null, staleMinutes } = {}) {
    const envStale = Number(process.env.STALE_WEB_SESSION_MINUTES ?? 15);
    const effectiveStale =
      Number.isFinite(Number(staleMinutes)) && Number(staleMinutes) > 0
        ? Math.round(Number(staleMinutes))
        : Number.isFinite(envStale) && envStale > 0
          ? Math.round(envStale)
          : 15;

    const plantToday = getPlantISODate(new Date());
    const text = `
      SELECT
        s.id,
        s.employee_code,
        TO_CHAR(s.attendance_date, 'YYYY-MM-DD') AS attendance_date,
        s.check_in_time,
        s.total_regular_minutes,
        s.total_overtime_minutes,
        sh.scheduled_duration_minutes,
        sh.ot_limit_buffer_minutes,
        COALESCE(
          (SELECT MAX(p.recorded_at) FROM attendance_pings p WHERE p.session_id = s.id),
          s.check_in_time
        ) AS last_activity_at
      FROM attendance_sessions s
      JOIN employees e ON e.employee_code = s.employee_code
      LEFT JOIN shifts sh ON sh.id = e.shift_id
      WHERE s.status = 'IN_PROGRESS'
        AND s.check_out_time IS NULL
        AND s.source IN ('WEB', 'MOBILE')
        AND ($1::text IS NULL OR s.employee_code = $1)
        AND (
          s.attendance_date < $2::date
          OR COALESCE(
            (SELECT MAX(p.recorded_at) FROM attendance_pings p WHERE p.session_id = s.id),
            s.check_in_time
          ) < (NOW() - ($3::int * INTERVAL '1 minute'))
        );
    `;

    const staleRows = await query(text, [employeeCode, plantToday, effectiveStale]);
    let closedCount = 0;

    for (const row of staleRows.rows) {
      const checkInMs = new Date(row.check_in_time).getTime();
      const lastActMs = new Date(row.last_activity_at).getTime();
      const effectiveCheckOutIso = new Date(Math.max(checkInMs, lastActMs)).toISOString();
      const priorWorkedMinutes =
        (Number(row.total_regular_minutes) || 0) + (Number(row.total_overtime_minutes) || 0);
      const shift =
        row.scheduled_duration_minutes != null
          ? {
              scheduled_duration_minutes: row.scheduled_duration_minutes,
              ot_limit_buffer_minutes: row.ot_limit_buffer_minutes,
            }
          : null;

      const calc = calculateShiftAttendance(
        row.check_in_time,
        effectiveCheckOutIso,
        shift,
        priorWorkedMinutes
      );
      const reasonSuffix =
        row.attendance_date < plantToday
          ? "previous shift day ended without check-out"
          : "portal or server disconnected without check-out";

      await this.updateSessionCheckOut(row.id, {
        checkOutTime: effectiveCheckOutIso,
        totalRegularMinutes: calc.totalRegularMinutes,
        totalOvertimeMinutes: calc.totalOvertimeMinutes,
        status: calc.status,
        needsHrReview: true,
        hrReviewReason: calc.hrReviewReason
          ? `${calc.hrReviewReason} (${reasonSuffix})`
          : `Auto-closed at last active time (${reasonSuffix})`,
      });
      closedCount += 1;
    }

    return closedCount;
  }
}
