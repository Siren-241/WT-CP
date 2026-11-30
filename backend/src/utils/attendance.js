/**
 * Attendance helper utilities for shift-based regular/overtime duration calculations.
 */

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
