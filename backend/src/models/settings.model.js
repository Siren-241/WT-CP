import { query } from "../db/index.js";

export class SettingsModel {
  /**
   * Get global system settings (singleton row id=1)
   * @returns {Promise<Object>}
   */
  static async getSettings() {
    const text = `
      SELECT 
        id,
        mobile_attendance_enabled,
        allowed_wifi_ssids,
        allowed_wifi_bssids,
        allowed_ip_subnets,
        geofence_latitude,
        geofence_longitude,
        geofence_radius_meters,
        retention_period_days,
        updated_by_employee_code,
        updated_at
      FROM system_settings
      ORDER BY id ASC
      LIMIT 1;
    `;
    const result = await query(text);

    if (result.rows.length === 0) {
      // Create default settings if table is empty
      const insertText = `
        INSERT INTO system_settings (
          id,
          mobile_attendance_enabled,
          allowed_wifi_ssids,
          allowed_wifi_bssids,
          allowed_ip_subnets,
          geofence_latitude,
          geofence_longitude,
          geofence_radius_meters,
          retention_period_days,
          updated_at
        ) VALUES (1, false, '{}', '{}', '{}', NULL, NULL, 150, 90, NOW())
        RETURNING *;
      `;
      const insertResult = await query(insertText);
      return insertResult.rows[0];
    }

    return result.rows[0];
  }

  /**
   * Update global system settings
   * @param {Object} fields
   * @param {string} updatedByEmployeeCode
   * @returns {Promise<Object>}
   */
  static async updateSettings(fields, updatedByEmployeeCode) {
    const fieldMap = {
      mobileAttendanceEnabled: "mobile_attendance_enabled",
      allowedWifiSsids: "allowed_wifi_ssids",
      allowedWifiBssids: "allowed_wifi_bssids",
      allowedIpSubnets: "allowed_ip_subnets",
      geofenceLatitude: "geofence_latitude",
      geofenceLongitude: "geofence_longitude",
      geofenceRadiusMeters: "geofence_radius_meters",
      retentionPeriodDays: "retention_period_days",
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

    if (updatedByEmployeeCode) {
      updates.push(`updated_by_employee_code = $${paramIndex++}`);
      values.push(updatedByEmployeeCode);
    }

    updates.push(`updated_at = NOW()`);

    // Ensure row exists
    await this.getSettings();

    const text = `
      UPDATE system_settings
      SET ${updates.join(", ")}
      WHERE id = (SELECT id FROM system_settings ORDER BY id ASC LIMIT 1)
      RETURNING 
        id,
        mobile_attendance_enabled,
        allowed_wifi_ssids,
        allowed_wifi_bssids,
        allowed_ip_subnets,
        geofence_latitude,
        geofence_longitude,
        geofence_radius_meters,
        retention_period_days,
        updated_by_employee_code,
        updated_at;
    `;

    const result = await query(text, values);
    return result.rows[0];
  }
}
