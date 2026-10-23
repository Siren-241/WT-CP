import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ShiftModel } from "../models/shift.model.js";

/**
 * Helper to format shift row for full detail response
 * @param {Object} row
 * @returns {Object}
 */
const formatShiftResponse = (row) => ({
  id: row.id,
  shiftName: row.shift_name,
  startTime: row.start_time,
  endTime: row.end_time,
  scheduledDurationMinutes: Number(row.scheduled_duration_minutes),
  breakDurationMinutes: Number(row.break_duration_minutes),
  gracePeriodMinutes: Number(row.grace_period_minutes),
  otLimitBufferMinutes: Number(row.ot_limit_buffer_minutes),
});

/**
 * @route   POST /api/v1/shifts
 * @desc    Create a new shift configuration
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const createShift = asyncHandler(async (req, res) => {
  const {
    shiftName,
    shift_name,
    startTime,
    start_time,
    endTime,
    end_time,
    scheduledDurationMinutes,
    scheduled_duration_minutes,
    breakDurationMinutes,
    break_duration_minutes,
    gracePeriodMinutes,
    grace_period_minutes,
    otLimitBufferMinutes,
    ot_limit_buffer_minutes,
  } = req.body;

  const name = shiftName || shift_name;
  const start = startTime || start_time;
  const end = endTime || end_time;
  const duration = scheduledDurationMinutes ?? scheduled_duration_minutes;
  const breakDuration = breakDurationMinutes ?? break_duration_minutes ?? 60;
  const gracePeriod = gracePeriodMinutes ?? grace_period_minutes ?? 15;
  const otLimitBuffer = otLimitBufferMinutes ?? ot_limit_buffer_minutes ?? 30;

  if (!name || !name.trim()) {
    throw new ApiError(400, "shiftName is required");
  }

  if (!start) {
    throw new ApiError(400, "startTime is required (format HH:MM:SS or HH:MM)");
  }

  if (!end) {
    throw new ApiError(400, "endTime is required (format HH:MM:SS or HH:MM)");
  }

  if (duration === undefined || duration === null || isNaN(Number(duration))) {
    throw new ApiError(400, "scheduledDurationMinutes is required and must be a number");
  }

  const existingShift = await ShiftModel.findByName(name.trim());
  if (existingShift) {
    throw new ApiError(409, `Shift with name '${name.trim()}' already exists`);
  }

  const newShift = await ShiftModel.create({
    shiftName: name.trim(),
    startTime: start,
    endTime: end,
    scheduledDurationMinutes: Number(duration),
    breakDurationMinutes: Number(breakDuration),
    gracePeriodMinutes: Number(gracePeriod),
    otLimitBufferMinutes: Number(otLimitBuffer),
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        id: newShift.id,
        shiftName: newShift.shift_name,
        scheduledDurationMinutes: Number(newShift.scheduled_duration_minutes),
      },
      "Shift created successfully"
    )
  );
});

/**
 * @route   GET /api/v1/shifts
 * @desc    Retrieve all shift configurations
 * @access  Private (All authenticated users)
 */
export const getAllShifts = asyncHandler(async (req, res) => {
  const shifts = await ShiftModel.findAll();
  const formattedShifts = shifts.map(formatShiftResponse);

  return res.status(200).json(
    new ApiResponse(200, formattedShifts, "Shifts retrieved successfully")
  );
});

/**
 * @route   GET /api/v1/shifts/:id
 * @desc    Retrieve single shift details by ID
 * @access  Private (All authenticated users)
 */
export const getShiftById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!id) {
    throw new ApiError(400, "Shift ID is required");
  }

  const shift = await ShiftModel.findById(id);
  if (!shift) {
    throw new ApiError(404, `Shift with ID '${id}' not found`);
  }

  return res.status(200).json(
    new ApiResponse(200, formatShiftResponse(shift), "Shift retrieved successfully")
  );
});

/**
 * @route   PUT /api/v1/shifts/:id
 * @desc    Update an existing shift configuration
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const updateShift = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    shiftName,
    shift_name,
    startTime,
    start_time,
    endTime,
    end_time,
    scheduledDurationMinutes,
    scheduled_duration_minutes,
    breakDurationMinutes,
    break_duration_minutes,
    gracePeriodMinutes,
    grace_period_minutes,
    otLimitBufferMinutes,
    ot_limit_buffer_minutes,
  } = req.body;

  if (!id) {
    throw new ApiError(400, "Shift ID is required");
  }

  const existingShift = await ShiftModel.findById(id);
  if (!existingShift) {
    throw new ApiError(404, `Shift with ID '${id}' not found`);
  }

  const updateFields = {};

  const name = shiftName || shift_name;
  if (name !== undefined) {
    if (!name.trim()) {
      throw new ApiError(400, "shiftName cannot be empty");
    }
    updateFields.shiftName = name.trim();
  }

  const start = startTime || start_time;
  if (start !== undefined) updateFields.startTime = start;

  const end = endTime || end_time;
  if (end !== undefined) updateFields.endTime = end;

  const duration = scheduledDurationMinutes ?? scheduled_duration_minutes;
  if (duration !== undefined) updateFields.scheduledDurationMinutes = Number(duration);

  const breakDuration = breakDurationMinutes ?? break_duration_minutes;
  if (breakDuration !== undefined) updateFields.breakDurationMinutes = Number(breakDuration);

  const gracePeriod = gracePeriodMinutes ?? grace_period_minutes;
  if (gracePeriod !== undefined) updateFields.gracePeriodMinutes = Number(gracePeriod);

  const otLimitBuffer = otLimitBufferMinutes ?? ot_limit_buffer_minutes;
  if (otLimitBuffer !== undefined) updateFields.otLimitBufferMinutes = Number(otLimitBuffer);

  const updatedShift = await ShiftModel.update(id, updateFields);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        id: updatedShift.id,
        shiftName: updatedShift.shift_name,
      },
      "Shift updated successfully"
    )
  );
});

/**
 * @route   DELETE /api/v1/shifts/:id
 * @desc    Delete a shift configuration
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const deleteShift = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!id) {
    throw new ApiError(400, "Shift ID is required");
  }

  const existingShift = await ShiftModel.findById(id);
  if (!existingShift) {
    throw new ApiError(404, `Shift with ID '${id}' not found`);
  }

  // Prevent deletion if employees are assigned to this shift
  const employeeCount = await ShiftModel.countAssignedEmployees(id);
  if (employeeCount > 0) {
    throw new ApiError(
      400,
      `Cannot delete shift '${existingShift.shift_name}' because ${employeeCount} employee(s) are assigned to it.`
    );
  }

  await ShiftModel.delete(id);

  return res.status(200).json(
    new ApiResponse(
      200,
      { id, shiftName: existingShift.shift_name },
      "Shift deleted successfully"
    )
  );
});
