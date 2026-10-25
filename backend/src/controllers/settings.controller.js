import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { SettingsModel } from "../models/settings.model.js";

/**
 * Format settings row to API Contract shape
 * @param {Object} row
 * @returns {Object}
 */
const formatSettingsResponse = (row) => ({
  mobileAttendanceEnabled: Boolean(row.mobile_attendance_enabled),
  allowedWifiSsids: Array.isArray(row.allowed_wifi_ssids) ? row.allowed_wifi_ssids : [],
  allowedWifiBssids: Array.isArray(row.allowed_wifi_bssids) ? row.allowed_wifi_bssids : [],
  allowedIpSubnets: Array.isArray(row.allowed_ip_subnets) ? row.allowed_ip_subnets : [],
  geofenceLatitude: row.geofence_latitude !== null ? Number(row.geofence_latitude) : null,
  geofenceLongitude: row.geofence_longitude !== null ? Number(row.geofence_longitude) : null,
  geofenceRadiusMeters: row.geofence_radius_meters !== null ? Number(row.geofence_radius_meters) : null,
  retentionPeriodDays: Number(row.retention_period_days),
});

/**
 * @route   GET /api/v1/settings
 * @desc    Retrieve global system configuration
 * @access  Private (All authenticated users)
 */
export const getSystemSettings = asyncHandler(async (req, res) => {
  const settings = await SettingsModel.getSettings();

  return res.status(200).json(
    new ApiResponse(
      200,
      formatSettingsResponse(settings),
      "System settings retrieved successfully"
    )
  );
});

/**
 * @route   PUT /api/v1/settings
 * @desc    Modify global system settings
 * @access  Private (SUPER_ADMIN only)
 */
export const updateSystemSettings = asyncHandler(async (req, res) => {
  const {
    mobileAttendanceEnabled,
    mobile_attendance_enabled,
    allowedWifiSsids,
    allowed_wifi_ssids,
    allowedWifiBssids,
    allowed_wifi_bssids,
    allowedIpSubnets,
    allowed_ip_subnets,
    geofenceLatitude,
    geofence_latitude,
    geofenceLongitude,
    geofence_longitude,
    geofenceRadiusMeters,
    geofence_radius_meters,
    retentionPeriodDays,
    retention_period_days,
  } = req.body;

  const updateFields = {};

  const mobile = mobileAttendanceEnabled ?? mobile_attendance_enabled;
  if (mobile !== undefined) {
    updateFields.mobileAttendanceEnabled = Boolean(mobile);
  }

  const ssids = allowedWifiSsids ?? allowed_wifi_ssids;
  if (ssids !== undefined) {
    if (!Array.isArray(ssids)) {
      throw new ApiError(400, "allowedWifiSsids must be an array of strings");
    }
    updateFields.allowedWifiSsids = ssids;
  }

  const bssids = allowedWifiBssids ?? allowed_wifi_bssids;
  if (bssids !== undefined) {
    if (!Array.isArray(bssids)) {
      throw new ApiError(400, "allowedWifiBssids must be an array of strings");
    }
    updateFields.allowedWifiBssids = bssids;
  }

  const subnets = allowedIpSubnets ?? allowed_ip_subnets;
  if (subnets !== undefined) {
    if (!Array.isArray(subnets)) {
      throw new ApiError(400, "allowedIpSubnets must be an array of strings");
    }
    updateFields.allowedIpSubnets = subnets;
  }

  const lat = geofenceLatitude ?? geofence_latitude;
  if (lat !== undefined) {
    if (lat !== null && isNaN(Number(lat))) {
      throw new ApiError(400, "geofenceLatitude must be a valid number or null");
    }
    updateFields.geofenceLatitude = lat !== null ? Number(lat) : null;
  }

  const lng = geofenceLongitude ?? geofence_longitude;
  if (lng !== undefined) {
    if (lng !== null && isNaN(Number(lng))) {
      throw new ApiError(400, "geofenceLongitude must be a valid number or null");
    }
    updateFields.geofenceLongitude = lng !== null ? Number(lng) : null;
  }

  const radius = geofenceRadiusMeters ?? geofence_radius_meters;
  if (radius !== undefined) {
    if (radius !== null && isNaN(Number(radius))) {
      throw new ApiError(400, "geofenceRadiusMeters must be a valid number or null");
    }
    updateFields.geofenceRadiusMeters = radius !== null ? Number(radius) : null;
  }

  const retention = retentionPeriodDays ?? retention_period_days;
  if (retention !== undefined) {
    if (isNaN(Number(retention)) || Number(retention) < 1) {
      throw new ApiError(400, "retentionPeriodDays must be a positive integer");
    }
    updateFields.retentionPeriodDays = Number(retention);
  }

  const updatedBy = req.user?.employee_code || null;
  await SettingsModel.updateSettings(updateFields, updatedBy);

  return res.status(200).json(
    new ApiResponse(200, null, "System settings updated successfully")
  );
});
