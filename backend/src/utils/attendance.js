/**
 * Attendance helper utilities for early arrival truncation,
 * shift-based regular/overtime duration calculations,
 * and network restriction validations.
 */

const DEFAULT_FACTORY_TIMEZONE = "Asia/Kolkata";

/**
 * Format a Date instance into YYYY-MM-DD in the configured factory timezone.
 * Falls back to UTC if the configured timezone is invalid.
 * @param {Date|string|number} dateInput
 * @param {string} [timeZone]
 * @returns {string}
 */
export function getPlantISODate(
  dateInput = new Date(),
  timeZone = process.env.FACTORY_TIMEZONE || DEFAULT_FACTORY_TIMEZONE
) {
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) {
    return new Date().toISOString().split("T")[0];
  }
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    if (map.year && map.month && map.day) {
      return `${map.year}-${map.month}-${map.day}`;
    }
  } catch {
    // Fallback below on invalid IANA timezone
  }
  return date.toISOString().split("T")[0];
}

function getLocalWallClockInstant(attendanceDate, timeStr, timeZone) {
  const [year, month, day] = attendanceDate.split("-").map(Number);
  const timeParts = timeStr.split(":");
  const hours = parseInt(timeParts[0], 10) || 0;
  const minutes = parseInt(timeParts[1], 10) || 0;
  const seconds = timeParts[2] ? parseInt(timeParts[2], 10) || 0 : 0;

  let guessMs = Date.UTC(year, month - 1, day, hours, minutes, seconds);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const targetMs = Date.UTC(year, month - 1, day, hours, minutes, seconds);
  for (let i = 0; i < 2; i += 1) {
    const formattedParts = formatter.formatToParts(new Date(guessMs));
    const map = Object.fromEntries(formattedParts.map((p) => [p.type, p.value]));
    const projMs = Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
      Number(map.hour) % 24,
      Number(map.minute),
      Number(map.second)
    );
    guessMs -= projMs - targetMs;
  }

  return new Date(guessMs);
}

/**
 * Truncate punch time if employee arrived before shift start time,
 * evaluated in the plant's local timezone (defaults to Asia/Kolkata).
 * @param {Date|string} punchTimestamp - The timestamp of the punch/check-in
 * @param {string} shiftStartTime - e.g. "09:00:00" or "09:00"
 * @param {string} attendanceDate - e.g. "2026-10-07"
 * @param {string} [timeZone] - IANA timezone identifier
 * @returns {Date} - Effective check-in timestamp
 */
export function truncateEarlyArrival(
  punchTimestamp,
  shiftStartTime,
  attendanceDate,
  timeZone = process.env.FACTORY_TIMEZONE || DEFAULT_FACTORY_TIMEZONE
) {
  const punchDate = new Date(punchTimestamp);
  if (!shiftStartTime || !attendanceDate) {
    return punchDate;
  }

  let shiftStartDate;
  try {
    shiftStartDate = getLocalWallClockInstant(attendanceDate, shiftStartTime, timeZone);
  } catch {
    const timeParts = shiftStartTime.split(":");
    const hours = parseInt(timeParts[0], 10) || 0;
    const minutes = parseInt(timeParts[1], 10) || 0;
    const seconds = timeParts[2] ? parseInt(timeParts[2], 10) || 0 : 0;
    const [year, month, day] = attendanceDate.split("-").map(Number);
    shiftStartDate = new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));
  }

  // If punch was recorded earlier than official shift start time, truncate to shift start time
  if (punchDate.getTime() < shiftStartDate.getTime()) {
    return shiftStartDate;
  }

  return punchDate;
}

function formatMinsLabel(minutes) {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

/**
 * Calculate regular minutes, capped overtime minutes, attendance status,
 * and whether the session should be flagged for HR review.
 * Supports multi-segment same-day attendance via `priorWorkedMinutes`.
 *
 * Rules:
 * - Total worked >= scheduledDuration (and <= maxSessionMinutes) -> PRESENT (not flagged)
 * - Total worked > maxSessionMinutes -> REQUIRES_HR_REVIEW (flagged)
 * - Total worked < scheduledDuration -> HALF_DAY (flagged for HR review in case employee stepped out on official duty)
 *
 * @param {Date|string} checkInTime
 * @param {Date|string} checkOutTime
 * @param {Object} [shift] - Shift definition from DB
 * @param {number} [priorWorkedMinutes=0] - Previously banked minutes from earlier same-day segment(s)
 * @returns {{ totalRegularMinutes: number, totalOvertimeMinutes: number, status: string, needsHrReview: boolean, hrReviewReason: string|null }}
 */
export function calculateShiftAttendance(
  checkInTime,
  checkOutTime,
  shift = null,
  priorWorkedMinutes = 0
) {
  const checkIn = new Date(checkInTime);
  const checkOut = new Date(checkOutTime);

  const segmentMinutes = Math.max(0, Math.round((checkOut.getTime() - checkIn.getTime()) / 60000));
  const prior = Math.max(0, Math.round(Number(priorWorkedMinutes) || 0));
  const totalWorkedMinutes = prior + segmentMinutes;

  const scheduledDuration = shift?.scheduled_duration_minutes ?? 480; // default 8h = 480m
  const otLimitBuffer = shift?.ot_limit_buffer_minutes ?? 30; // default 30m buffer

  const envMaxOt = Number(process.env.MAX_OVERTIME_MINUTES ?? 240);
  const maxOvertimeMinutes = Number.isFinite(envMaxOt) && envMaxOt >= 0 ? envMaxOt : 240;

  const envMaxSession = Number(process.env.MAX_SESSION_MINUTES ?? 840);
  const fallbackMaxSession = Number.isFinite(envMaxSession) && envMaxSession > 0 ? envMaxSession : 840;
  const maxSessionMinutes = Math.max(
    scheduledDuration + maxOvertimeMinutes + 120,
    fallbackMaxSession
  );

  let totalRegularMinutes = 0;
  let totalOvertimeMinutes = 0;
  let status = "PRESENT";
  let needsHrReview = false;
  let hrReviewReason = null;

  if (totalWorkedMinutes >= scheduledDuration) {
    totalRegularMinutes = scheduledDuration;
    const rawOvertime = totalWorkedMinutes - scheduledDuration;
    const cappedOvertime = Math.min(rawOvertime, maxOvertimeMinutes);
    totalOvertimeMinutes = rawOvertime >= otLimitBuffer ? cappedOvertime : 0;
    if (totalWorkedMinutes > maxSessionMinutes) {
      status = "REQUIRES_HR_REVIEW";
      needsHrReview = true;
      hrReviewReason = `Extended session (${formatMinsLabel(totalWorkedMinutes)} exceeded daily limit) — verify check-out`;
    } else {
      status = "PRESENT";
    }
  } else {
    totalRegularMinutes = totalWorkedMinutes;
    totalOvertimeMinutes = 0;
    status = "HALF_DAY";
    needsHrReview = true;
    hrReviewReason = `Short working hours (${formatMinsLabel(totalWorkedMinutes)} of ${formatMinsLabel(scheduledDuration)} required) — verify if stepped out on official duty`;
  }

  return {
    totalRegularMinutes,
    totalOvertimeMinutes,
    status,
    needsHrReview,
    hrReviewReason,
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
