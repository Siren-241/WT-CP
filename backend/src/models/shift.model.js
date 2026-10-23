import { query } from "../db/index.js";

export class ShiftModel {
  /**
   * Find a shift by its UUID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  static async findById(id) {
    const text = `
      SELECT 
        id,
        shift_name,
        start_time::text,
        end_time::text,
        scheduled_duration_minutes,
        break_duration_minutes,
        grace_period_minutes,
        ot_limit_buffer_minutes,
        created_at,
        updated_at
      FROM shifts
      WHERE id = $1;
    `;
    const result = await query(text, [id]);
    return result.rows[0] || null;
  }

  /**
   * Find a shift by shift_name (for duplicate checks)
   * @param {string} shiftName
   * @returns {Promise<Object|null>}
   */
  static async findByName(shiftName) {
    const text = `
      SELECT id, shift_name
      FROM shifts
      WHERE LOWER(shift_name) = LOWER($1);
    `;
    const result = await query(text, [shiftName]);
    return result.rows[0] || null;
  }

  /**
   * Retrieve all shifts
   * @returns {Promise<Array<Object>>}
   */
  static async findAll() {
    const text = `
      SELECT 
        id,
        shift_name,
        start_time::text,
        end_time::text,
        scheduled_duration_minutes,
        break_duration_minutes,
        grace_period_minutes,
        ot_limit_buffer_minutes,
        created_at,
        updated_at
      FROM shifts
      ORDER BY created_at ASC;
    `;
    const result = await query(text);
    return result.rows;
  }

  /**
   * Create a new shift
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  static async create({
    shiftName,
    startTime,
    endTime,
    scheduledDurationMinutes,
    breakDurationMinutes = 60,
    gracePeriodMinutes = 15,
    otLimitBufferMinutes = 30,
  }) {
    const text = `
      INSERT INTO shifts (
        shift_name,
        start_time,
        end_time,
        scheduled_duration_minutes,
        break_duration_minutes,
        grace_period_minutes,
        ot_limit_buffer_minutes,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      RETURNING 
        id,
        shift_name,
        start_time::text,
        end_time::text,
        scheduled_duration_minutes,
        break_duration_minutes,
        grace_period_minutes,
        ot_limit_buffer_minutes,
        created_at,
        updated_at;
    `;
    const values = [
      shiftName,
      startTime,
      endTime,
      scheduledDurationMinutes,
      breakDurationMinutes,
      gracePeriodMinutes,
      otLimitBufferMinutes,
    ];
    const result = await query(text, values);
    return result.rows[0];
  }

  /**
   * Update an existing shift by id
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object|null>}
   */
  static async update(id, fields) {
    const fieldMap = {
      shiftName: "shift_name",
      startTime: "start_time",
      endTime: "end_time",
      scheduledDurationMinutes: "scheduled_duration_minutes",
      breakDurationMinutes: "break_duration_minutes",
      gracePeriodMinutes: "grace_period_minutes",
      otLimitBufferMinutes: "ot_limit_buffer_minutes",
    };

    const updates = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, dbCol] of Object.entries(fieldMap)) {
      if (fields[key] !== undefined) {
        updates.push(`${dbCol} = $${paramIndex++}`);
        values.push(fields[key]);
      }
    }

    if (updates.length === 0) {
      return await this.findById(id);
    }

    updates.push(`updated_at = NOW()`);
    values.push(id);

    const text = `
      UPDATE shifts
      SET ${updates.join(", ")}
      WHERE id = $${paramIndex}
      RETURNING 
        id,
        shift_name,
        start_time::text,
        end_time::text,
        scheduled_duration_minutes,
        break_duration_minutes,
        grace_period_minutes,
        ot_limit_buffer_minutes,
        created_at,
        updated_at;
    `;

    const result = await query(text, values);
    return result.rows[0] || null;
  }

  /**
   * Count employees assigned to a shift
   * @param {string} shiftId
   * @returns {Promise<number>}
   */
  static async countAssignedEmployees(shiftId) {
    const text = `
      SELECT COUNT(*)::int as count
      FROM employees
      WHERE shift_id = $1;
    `;
    const result = await query(text, [shiftId]);
    return result.rows[0]?.count || 0;
  }

  /**
   * Delete shift by id
   * @param {string} id
   * @returns {Promise<boolean>}
   */
  static async delete(id) {
    const text = `
      DELETE FROM shifts
      WHERE id = $1;
    `;
    const result = await query(text, [id]);
    return result.rowCount > 0;
  }
}
