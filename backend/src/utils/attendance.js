/**
 * Attendance helper utilities for early arrival truncation,
 * shift-based regular/overtime duration calculations,
 * and network restriction validations.
 */

/**
 * Truncate punch time if employee arrived before shift start time.
 * @param {Date|string} punchTimestamp - The timestamp of the punch/check-in
 * @param {string} shiftStartTime - e.g. "09:00:00" or "09:00"
 * @param {string} attendanceDate - e.g. "2026-10-07"
 * @returns {Date} - Effective check-in timestamp
 */
export function truncateEarlyArrival(punchTimestamp, shiftStartTime, attendanceDate) {
  const punchDate = new Date(punchTimestamp);
  if (!shiftStartTime || !attendanceDate) {
    return punchDate;
  }

  // Construct shift start datetime
  // Handle TIME format "HH:MM:SS" or "HH:MM"
  const timeParts = shiftStartTime.split(":");
  const hours = parseInt(timeParts[0], 10);
  const minutes = parseInt(timeParts[1], 10);
  const seconds = timeParts[2] ? parseInt(timeParts[2], 10) : 0;

  // Build ISO string in UTC or matching date
  const [year, month, day] = attendanceDate.split("-").map(Number);
  const shiftStartDate = new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));

  // If punch was recorded earlier than official shift start time, truncate to shift start time
  if (punchDate.getTime() < shiftStartDate.getTime()) {
    return shiftStartDate;
  }

  return punchDate;
}

/**
 * Calculate regular minutes, overtime minutes, and attendance status
 * according to shift parameters.
 * @param {Date|string} checkInTime
 * @param {Date|string} checkOutTime
 * @param {Object} [shift] - Shift definition from DB
 * @returns {{ totalRegularMinutes: number, totalOvertimeMinutes: number, status: string }}
 */
export function calculateShiftAttendance(checkInTime, checkOutTime, shift = null) {
  const checkIn = new Date(checkInTime);
  const checkOut = new Date(checkOutTime);

  const elapsedMinutes = Math.max(0, Math.round((checkOut.getTime() - checkIn.getTime()) / 60000));

  const scheduledDuration = shift?.scheduled_duration_minutes ?? 480; // default 8h = 480m
  const otLimitBuffer = shift?.ot_limit_buffer_minutes ?? 30; // default 30m buffer

  let totalRegularMinutes = 0;
  let totalOvertimeMinutes = 0;
  let status = "PRESENT";

  if (elapsedMinutes >= scheduledDuration) {
    totalRegularMinutes = scheduledDuration;
    const rawOvertime = elapsedMinutes - scheduledDuration;
    totalOvertimeMinutes = rawOvertime >= otLimitBuffer ? rawOvertime : 0;
    status = "PRESENT";
  } else {
    totalRegularMinutes = elapsedMinutes;
    totalOvertimeMinutes = 0;
    const halfDayThreshold = Math.floor(scheduledDuration / 2);

    if (totalRegularMinutes >= halfDayThreshold) {
      status = "HALF_DAY";
    } else {
      status = "REQUIRES_HR_REVIEW";
    }
  }

  return {
    totalRegularMinutes,
    totalOvertimeMinutes,
    status,
  };
}

/**
 * Validate client IP against allowed CIDR subnets or IP addresses.
 * If allowedSubnets is empty, all IPs are permitted.
 * @param {string} clientIp
 * @param {string[]} allowedSubnets
 * @returns {boolean}
 */
export function isIpAllowed(clientIp, allowedSubnets = []) {
  if (!allowedSubnets || allowedSubnets.length === 0) {
    return true;
  }
  if (!clientIp) {
    return false;
  }

  const cleanClientIp = clientIp.trim();

  return allowedSubnets.some((subnet) => {
    const trimmed = subnet.trim();
    if (trimmed === cleanClientIp) return true;

    // Check simple CIDR prefix match (e.g. 192.168.10.0/24)
    if (trimmed.includes("/")) {
      const [subnetIp, maskStr] = trimmed.split("/");
      const mask = parseInt(maskStr, 10);
      if (mask === 24) {
        const clientPrefix = cleanClientIp.split(".").slice(0, 3).join(".");
        const subnetPrefix = subnetIp.split(".").slice(0, 3).join(".");
        return clientPrefix === subnetPrefix;
      }
      if (mask === 16) {
        const clientPrefix = cleanClientIp.split(".").slice(0, 2).join(".");
        const subnetPrefix = subnetIp.split(".").slice(0, 2).join(".");
        return clientPrefix === subnetPrefix;
      }
    }

    return false;
  });
}

/**
 * Validate Wi-Fi BSSID against allowed list.
 * If allowedBssids is empty, all BSSIDs are permitted.
 * @param {string} wifiBssid
 * @param {string[]} allowedBssids
 * @returns {boolean}
 */
export function isWifiAllowed(wifiBssid, allowedBssids = []) {
  if (!allowedBssids || allowedBssids.length === 0) {
    return true;
  }
  if (!wifiBssid) {
    return false;
  }
  const cleanBssid = wifiBssid.trim().toLowerCase();
  return allowedBssids.some((bssid) => bssid.trim().toLowerCase() === cleanBssid);
}

/**
 * Calculate the great-circle distance between two coordinates using the Haversine formula.
 * @param {number} lat1
 * @param {number} lng1
 * @param {number} lat2
 * @param {number} lng2
 * @returns {number} Distance in meters
 */
export function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  const EARTH_RADIUS_METERS = 6371000;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
}

/**
 * Check whether an employee's coordinates fall within the configured geofence radius.
 * @param {number} employeeLat
 * @param {number} employeeLng
 * @param {number} centerLat
 * @param {number} centerLng
 * @param {number} radiusMeters
 * @returns {boolean}
 */
export function isWithinGeofence(employeeLat, employeeLng, centerLat, centerLng, radiusMeters) {
  const distance = calculateDistanceMeters(employeeLat, employeeLng, centerLat, centerLng);
  return distance <= radiusMeters;
}
