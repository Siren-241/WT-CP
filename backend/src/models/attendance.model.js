import { query, getClient } from "../db/index.js";
import { calculateShiftAttendance } from "../utils/attendance.js";

export class AttendanceModel {
  /**
   * Find an active (IN_PROGRESS, check_out_time IS NULL) session for an employee
   * filtered by one or more source types.
   * @param {string} employeeCode
   * @param {string[]} [sources] - e.g. ['WEB', 'MOBILE'] for channel collision checks
   * @returns {Promise<Object|null>}
   */
  static async findActiveSessionByEmployee(employeeCode, sources = []) {
    let sourceFilter = "";
    const values = [employeeCode];

    if (sources.length > 0) {
      const placeholders = sources.map((_, i) => `$${i + 2}`).join(", ");
      sourceFilter = `AND source IN (${placeholders})`;
      values.push(...sources);
    }

    const text = `
      SELECT 
        id,
        employee_code,
        attendance_date,
        source,
        check_in_time,
        check_out_time,
        status
      FROM attendance_sessions
      WHERE employee_code = $1 
        AND status = 'IN_PROGRESS' 
        AND check_out_time IS NULL
        ${sourceFilter}
      ORDER BY check_in_time DESC
      LIMIT 1;
    `;

    const result = await query(text, values);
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
    const text = `
      SELECT 
        id,
        employee_code,
        attendance_date,
        source,
        check_in_time,
        check_out_time,
        status
      FROM attendance_sessions
      WHERE employee_code = $1 
        AND status = 'IN_PROGRESS' 
        AND check_out_time IS NULL
        AND check_in_time >= ($2::timestamptz - INTERVAL '${hours} hours')
        AND check_in_time <= $2::timestamptz
      ORDER BY check_in_time DESC
      LIMIT 1;
    `;

    const result = await query(text, [employeeCode, refIso]);
    return result.rows[0] || null;
  }

  /**
   * Find a recently created session within N minutes for debouncing.
   * @param {string} employeeCode
   * @param {number} [minutes=5]
   * @returns {Promise<Object|null>}
   */
  static async findRecentPunchSession(employeeCode, minutes = 5) {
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
        AND (created_at >= NOW() - INTERVAL '${minutes} minutes' OR updated_at >= NOW() - INTERVAL '${minutes} minutes')
      ORDER BY updated_at DESC
      LIMIT 1;
    `;

    const result = await query(text, [employeeCode]);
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
    const result = await query(text, values);
    return result.rows[0];
  }

  /**
   * Update session with check-out data and computed hours.
   * @param {string} sessionId
   * @param {Object} data
   * @returns {Promise<Object|null>}
   */
  static async updateSessionCheckOut(sessionId, { checkOutTime, totalRegularMinutes, totalOvertimeMinutes, status }) {
    const text = `
      UPDATE attendance_sessions
      SET 
        check_out_time = $1,
        total_regular_minutes = $2,
        total_overtime_minutes = $3,
        status = $4,
        updated_at = NOW()
      WHERE id = $5
      RETURNING 
        id,
        employee_code,
        check_in_time,
        check_out_time,
        total_regular_minutes,
        total_overtime_minutes,
        status;
    `;

    const values = [checkOutTime, totalRegularMinutes, totalOvertimeMinutes, status, sessionId];
    const result = await query(text, values);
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
   * Override an attendance session and atomically append a session audit ledger entry.
   * The session row is locked for the duration of the transaction to prevent races.
   * @param {string} sessionId
   * @param {Object} changes - { checkInTime?, checkOutTime?, status? }
   * @param {Object|null} shift - Employee shift definition for duration recalculation
   * @param {string} modifiedByEmployeeCode
   * @param {string} reason
   * @returns {Promise<Object|null>} - Updated session row, or null when not found
   */
  static async overrideSessionWithAudit(
    sessionId,
    changes,
    shift,
    modifiedByEmployeeCode,
    reason
  ) {
    const client = await getClient();

    try {
      await client.query("BEGIN");

      const currentResult = await client.query(
        `
          SELECT
            id,
            employee_code,
            attendance_date,
            source,
            check_in_time,
            check_out_time,
            total_regular_minutes,
            total_overtime_minutes,
            status
          FROM attendance_sessions
          WHERE id = $1
          FOR UPDATE;
        `,
        [sessionId]
      );

      const current = currentResult.rows[0];
      if (!current) {
        await client.query("ROLLBACK");
        return null;
      }

      const nextCheckIn =
        changes.checkInTime !== undefined ? changes.checkInTime : current.check_in_time;
      const nextCheckOut =
        changes.checkOutTime !== undefined ? changes.checkOutTime : current.check_out_time;

      let totalRegularMinutes = current.total_regular_minutes;
      let totalOvertimeMinutes = current.total_overtime_minutes;
      let calculatedStatus = current.status;

      if (changes.checkInTime !== undefined || changes.checkOutTime !== undefined) {
        if (nextCheckOut) {
          const calculated = calculateShiftAttendance(nextCheckIn, nextCheckOut, shift);
          totalRegularMinutes = calculated.totalRegularMinutes;
          totalOvertimeMinutes = calculated.totalOvertimeMinutes;
          calculatedStatus = calculated.status;
        } else {
          totalRegularMinutes = 0;
          totalOvertimeMinutes = 0;
          calculatedStatus = "IN_PROGRESS";
        }
      }

      const nextStatus =
        changes.status !== undefined ? changes.status : calculatedStatus;

      const updateResult = await client.query(
        `
          UPDATE attendance_sessions
          SET
            check_in_time = $1,
            check_out_time = $2,
            total_regular_minutes = $3,
            total_overtime_minutes = $4,
            status = $5,
            updated_at = NOW()
          WHERE id = $6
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
            created_at,
            updated_at;
        `,
        [
          nextCheckIn,
          nextCheckOut,
          totalRegularMinutes,
          totalOvertimeMinutes,
          nextStatus,
          sessionId,
        ]
      );

      await client.query(
        `
          INSERT INTO session_audit_logs (
            session_id,
            modified_by_employee_code,
            reason,
            previous_check_in_time,
            new_check_in_time,
            previous_check_out_time,
            new_check_out_time,
            previous_status,
            new_status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);
        `,
        [
          sessionId,
          modifiedByEmployeeCode,
          reason,
          current.check_in_time,
          nextCheckIn,
          current.check_out_time,
          nextCheckOut,
          current.status,
          nextStatus,
        ]
      );

      await client.query("COMMIT");
      return updateResult.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Retrieve the audit ledger for an attendance session, newest first.
   * @param {string} sessionId
   * @returns {Promise<Array<Object>>}
   */
  static async findAuditLogsBySessionId(sessionId) {
    const text = `
      SELECT
        id,
        session_id,
        modified_at,
        modified_by_employee_code,
        reason,
        previous_check_in_time,
        new_check_in_time,
        previous_check_out_time,
        new_check_out_time,
        previous_status,
        new_status
      FROM session_audit_logs
      WHERE session_id = $1
      ORDER BY modified_at DESC;
    `;

    const result = await query(text, [sessionId]);
    return result.rows;
  }
}
