import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ShiftModel } from "../models/shift.model.js";
import { query } from "../db/index.js";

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
  const breakDuration = breakDurationMinutes ?? break_duration_minutes ?? 60;
  const gracePeriod = gracePeriodMinutes ?? grace_period_minutes ?? 15;
  const otLimitBuffer = otLimitBufferMinutes ?? ot_limit_buffer_minutes ?? 30;

  if (!name || !name.trim()) {
    throw new ApiError(400, "shiftName is required");
  }

  const cleanTime = (t) => {
    if (!t) return "08:00:00";
    const parts = String(t).trim().split(":");
    const h = (parts[0] || "00").padStart(2, "0");
    const m = (parts[1] || "00").padStart(2, "0");
    const s = (parts[2] || "00").slice(0, 2).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  const formattedStart = cleanTime(start);
  const formattedEnd = cleanTime(end);

  let duration = scheduledDurationMinutes ?? scheduled_duration_minutes;
  if (duration === undefined || duration === null || isNaN(Number(duration))) {
    try {
      const [sh, sm] = formattedStart.split(":").map(Number);
      const [eh, em] = formattedEnd.split(":").map(Number);
      let diff = (eh * 60 + em) - (sh * 60 + sm);
      if (diff <= 0) diff += 24 * 60;
      duration = diff;
    } catch {
      duration = 480;
    }
  }

  const existingShift = await ShiftModel.findByName(name.trim());
  if (existingShift) {
    throw new ApiError(409, `Shift with name '${name.trim()}' already exists`);
  }

  const newShift = await ShiftModel.create({
    shiftName: name.trim(),
    startTime: formattedStart,
    endTime: formattedEnd,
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

const findShiftByIdOrName = async (idOrName) => {
  if (!idOrName) return null;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrName);
  if (isUuid) {
    const shift = await ShiftModel.findById(idOrName);
    if (shift) return shift;
  }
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
    WHERE LOWER(shift_name) = LOWER($1) 
       OR LOWER(shift_name) LIKE LOWER($2) ESCAPE '\'
    LIMIT 1;
  `;
  const escapedName = String(idOrName).replace(/[\\%_]/g, "\\$&");
  const res = await query(text, [idOrName, `%${escapedName}%`]);
  return res.rows[0] || null;
};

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

  const shift = await findShiftByIdOrName(id);
  if (!shift) {
    throw new ApiError(404, `Shift with ID or name '${id}' not found`);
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

  const existingShift = await findShiftByIdOrName(id);
  if (!existingShift) {
    throw new ApiError(404, `Shift with ID or name '${id}' not found`);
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

  const existingShift = await findShiftByIdOrName(id);
  if (!existingShift) {
    throw new ApiError(404, `Shift with ID or name '${id}' not found`);
  }

  // Unassign any employees assigned to this shift before deleting
  await query(
    `UPDATE employees SET shift_id = NULL, updated_at = NOW() WHERE shift_id = $1`,
    [existingShift.id]
  );

  await ShiftModel.delete(existingShift.id);

  return res.status(200).json(
    new ApiResponse(
      200,
      { id: existingShift.id, shiftName: existingShift.shift_name },
      "Shift deleted successfully"
    )
  );
});

/**
 * @route   POST /api/v1/shifts/:id/assign
 * @desc    Assign employees to a shift
 * @access  Private (SUPER_ADMIN, HR_MANAGER)
 */
export const assignShiftEmployees = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { employeeIds } = req.body;

  if (!id) {
    throw new ApiError(400, "Shift ID is required");
  }

  const existingShift = await findShiftByIdOrName(id);
  if (!existingShift) {
    throw new ApiError(404, `Shift with ID or name '${id}' not found`);
  }

  const shiftUuid = existingShift.id;

  if (!Array.isArray(employeeIds)) {
    throw new ApiError(400, "employeeIds array is required");
  }

  if (employeeIds.length === 0) {
    await query(
      `UPDATE employees SET shift_id = NULL, updated_at = NOW() WHERE shift_id = $1`,
      [shiftUuid]
    );
    return res.status(200).json(
      new ApiResponse(
        200,
        { assignedCount: 0, shiftId: shiftUuid },
        `Cleared assignments for shift '${existingShift.shift_name}'`
      )
    );
  }

  // Unassign employees previously in this shift who were not selected
  await query(
    `UPDATE employees SET shift_id = NULL, updated_at = NOW() WHERE shift_id = $1 AND NOT (employee_code = ANY($2::text[]))`,
    [shiftUuid, employeeIds]
  );

  // Assign selected employees to this shift
  const result = await query(
    `UPDATE employees SET shift_id = $1, updated_at = NOW() WHERE employee_code = ANY($2::text[])`,
    [shiftUuid, employeeIds]
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      { assignedCount: employeeIds.length, shiftId: shiftUuid },
      `Assigned ${employeeIds.length} employee(s) to shift '${existingShift.shift_name}'`
    )
  );
});
