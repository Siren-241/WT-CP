import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { EmployeeModel } from "../models/employee.model.js";
import { ShiftModel } from "../models/shift.model.js";
import { AttendanceModel } from "../models/attendance.model.js";
import {
  getPlantISODate,
  truncateEarlyArrival,
  calculateShiftAttendance,
} from "../utils/attendance.js";

/**
 * @route   POST /api/v1/hardware/biometric-punch
 * @desc    Ingest biometric punch events from physical terminals or simulation software.
 * @access  Private (Validated with X-Hardware-Token)
 */
export const recordBiometricPunch = asyncHandler(async (req, res) => {
  const { employeeCode, verificationType, verified, eventType, timestamp } = req.body;

  // Validation
  if (!employeeCode || !employeeCode.trim()) {
    throw new ApiError(400, "employeeCode is required");
  }

  if (!eventType || !["CHECK_IN", "CHECK_OUT"].includes(eventType.toUpperCase())) {
    throw new ApiError(400, "eventType must be either 'CHECK_IN' or 'CHECK_OUT'");
  }

  if (verified === false) {
    throw new ApiError(401, "Biometric verification failed at terminal");
  }

  const cleanEmployeeCode = employeeCode.trim();

  // Validate employee exists and is active
  const employee = await EmployeeModel.findByCode(cleanEmployeeCode);
  if (!employee) {
    throw new ApiError(404, `Employee with code '${cleanEmployeeCode}' not found`);
  }
  if (!employee.is_active) {
    throw new ApiError(403, `Employee account '${cleanEmployeeCode}' is deactivated`);
  }

  const punchTime = timestamp ? new Date(timestamp) : new Date();
  if (isNaN(punchTime.getTime())) {
    throw new ApiError(400, "Invalid timestamp format");
  }

  // 1. Debouncing: Identical punch events received within 5 minutes for the same employeeCode are ignored.
  const recentPunch = await AttendanceModel.findRecentPunchSession(cleanEmployeeCode, 5);
  if (recentPunch) {
    // If checking in and already in progress, or checking out and already checked out recently
    const isCheckInDuplicate =
      eventType.toUpperCase() === "CHECK_IN" && recentPunch.status === "IN_PROGRESS";
    const isCheckOutDuplicate =
      eventType.toUpperCase() === "CHECK_OUT" && recentPunch.status !== "IN_PROGRESS";

    if (isCheckInDuplicate || isCheckOutDuplicate) {
      return res.status(200).json(
        new ApiResponse(
          200,
          { sessionId: recentPunch.id },
          "Punch recorded successfully (debounced)"
        )
      );
    }
  }

  // 2. Channel Collision: Reject with 409 Conflict if active Web or Mobile session exists
  const activeWebOrMobile = await AttendanceModel.findActiveSessionByEmployee(
    cleanEmployeeCode,
    ["WEB", "MOBILE"]
  );
  if (activeWebOrMobile) {
    throw new ApiError(
      409,
      "Active Web or Mobile attendance session exists for this employee. Hardware punch rejected due to channel collision."
    );
  }

  // Fetch employee shift details for timing and overtime rules
  const shift = employee.shift_id ? await ShiftModel.findById(employee.shift_id) : null;

  if (eventType.toUpperCase() === "CHECK_IN") {
    // Check if an active hardware session is already open
    const activeHardwareSession = await AttendanceModel.findActiveSessionByEmployee(
      cleanEmployeeCode,
      ["HARDWARE"]
    );
    if (activeHardwareSession) {
      return res.status(200).json(
        new ApiResponse(
          200,
          { sessionId: activeHardwareSession.id },
          "Punch recorded successfully"
        )
      );
    }

    const attendanceDate = getPlantISODate(punchTime);

    const approvedLeaveToday = await AttendanceModel.hasApprovedLeaveOnDate(
      cleanEmployeeCode,
      attendanceDate
    );
    if (approvedLeaveToday) {
      throw new ApiError(
        409,
        `Check-in blocked: employee has an approved ${approvedLeaveToday.leave_type} leave on ${attendanceDate}.`
      );
    }

    const existingToday = await AttendanceModel.findSessionByEmployeeAndDate(
      cleanEmployeeCode,
      attendanceDate
    );
    if (existingToday) {
      if (existingToday.status === "ON_LEAVE") {
        throw new ApiError(409, `Check-in blocked: employee is ON_LEAVE on ${attendanceDate}.`);
      }
      if (existingToday.status === "ABSENT" && existingToday.check_out_time === null) {
        throw new ApiError(
          409,
          `Attendance for ${attendanceDate} is marked ABSENT. Contact HR to reopen.`
        );
      }

      const priorWorkedMinutes =
        (Number(existingToday.total_regular_minutes) || 0) +
        (Number(existingToday.total_overtime_minutes) || 0);
      const resumed = await AttendanceModel.resumeSession(existingToday.id, {
        checkInTime: punchTime.toISOString(),
        source: "HARDWARE",
        priorRegularMinutes: priorWorkedMinutes,
      });

      return res.status(200).json(
        new ApiResponse(
          200,
          { sessionId: resumed.id, resumed: true, priorWorkedMinutes },
          "Attendance session resumed successfully"
        )
      );
    }

    // 4. Early Arrival Truncation: Check-in timestamps recorded prior to official shift start time are truncated
    const effectiveCheckInTime = shift?.start_time
      ? truncateEarlyArrival(punchTime, shift.start_time, attendanceDate)
      : punchTime;

    const session = await AttendanceModel.createSession({
      employeeCode: cleanEmployeeCode,
      attendanceDate,
      source: "HARDWARE",
      checkInTime: effectiveCheckInTime.toISOString(),
      status: "IN_PROGRESS",
    });

    return res.status(200).json(
      new ApiResponse(
        200,
        { sessionId: session.id },
        "Punch recorded successfully"
      )
    );
  }

  if (eventType.toUpperCase() === "CHECK_OUT") {
    // 3. Night Shift Handling: Open sessions within the previous 14 hours are queried relative to punch time
    const openSession = await AttendanceModel.findOpenSessionWithinHours(cleanEmployeeCode, 14, punchTime);
    if (!openSession) {
      throw new ApiError(
        404,
        "No active attendance session found within the last 14 hours for this employee to check out"
      );
    }

    // Calculate regular and overtime minutes based on shift + prior segments
    const priorWorkedMinutes =
      (Number(openSession.total_regular_minutes) || 0) +
      (Number(openSession.total_overtime_minutes) || 0);
    const {
      totalRegularMinutes,
      totalOvertimeMinutes,
      status,
      needsHrReview,
      hrReviewReason,
    } = calculateShiftAttendance(
      openSession.check_in_time,
      punchTime,
      shift,
      priorWorkedMinutes
    );

    const updatedSession = await AttendanceModel.updateSessionCheckOut(openSession.id, {
      checkOutTime: punchTime.toISOString(),
      totalRegularMinutes,
      totalOvertimeMinutes,
      status,
      needsHrReview,
      hrReviewReason,
    });

    return res.status(200).json(
      new ApiResponse(
        200,
        { sessionId: updatedSession.id },
        "Punch recorded successfully"
      )
    );
  }
});

/**
 * @route   POST /api/v1/hardware/heartbeat
 * @desc    Heartbeat signal transmitted from physical biometric hardware every 60 seconds
 * @access  Private (Validated with X-Hardware-Token)
 */
export const recordHeartbeat = asyncHandler(async (req, res) => {
  const { terminalId, status, timestamp } = req.body;

  if (!terminalId || !terminalId.trim()) {
    throw new ApiError(400, "terminalId is required");
  }

  if (!status) {
    throw new ApiError(400, "status is required");
  }

  return res.status(200).json({
    success: true,
  });
});
