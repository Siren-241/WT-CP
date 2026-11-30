import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { getClient, query } from "../db/index.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const VALID_LEAVE_TYPES = new Set(["SICK", "ANNUAL", "CASUAL", "UNPAID"]);

function parseDate(value, fieldName) {
  if (value === undefined || value === "") return null;
  const parsed = typeof value === "string" && DATE_PATTERN.test(value)
    ? new Date(`${value}T00:00:00.000Z`)
    : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, `${fieldName} must be a valid YYYY-MM-DD date`);
  }
  return value;
}

function buildAttendanceFilters(filters) {
  const clauses = [];
  const values = [];
  const addFilter = (clause, value) => {
    values.push(value);
    clauses.push(clause.replace("?", `$${values.length}`));
  };

  if (filters.startDate) addFilter("s.attendance_date >= ?::date", filters.startDate);
  if (filters.endDate) addFilter("s.attendance_date <= ?::date", filters.endDate);
  if (filters.departmentCode) addFilter("e.department_code = ?", filters.departmentCode);
  if (filters.employeeCode) addFilter("s.employee_code = ?", filters.employeeCode);

  return {
    values,
    whereClause: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
  };
}

const attendanceSelect = `
  SELECT
    s.id AS "sessionId",
    s.employee_code AS "employeeCode",
    e.first_name AS "firstName",
    e.last_name AS "lastName",
    e.department_code AS "departmentCode",
    s.attendance_date AS "attendanceDate",
    s.check_in_time AS "checkInTime",
    s.check_out_time AS "checkOutTime",
    s.total_regular_minutes AS "totalRegularMinutes",
    s.total_overtime_minutes AS "totalOvertimeMinutes",
    s.status
  FROM attendance_sessions s
  JOIN employees e ON e.employee_code = s.employee_code
`;

function csvCell(value) {
  let text = value === null || value === undefined
    ? ""
    : value instanceof Date
      ? value.toISOString()
      : String(value);
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

const csvColumns = [
  ["Attendance Date", "attendanceDate"],
  ["Employee Code", "employeeCode"],
  ["First Name", "firstName"],
  ["Last Name", "lastName"],
  ["Department Code", "departmentCode"],
  ["Check-in Time", "checkInTime"],
  ["Check-out Time", "checkOutTime"],
  ["Regular Minutes", "totalRegularMinutes"],
  ["Overtime Minutes", "totalOvertimeMinutes"],
  ["Status", "status"],
];

export const getLiveAttendanceStatus = asyncHandler(async (_req, res) => {
  const result = await query(`
    SELECT
      d.department_code AS "departmentCode",
      COUNT(DISTINCT s.employee_code)::int AS "activeCount"
    FROM departments d
    LEFT JOIN employees e
      ON e.department_code = d.department_code
      AND e.is_active = TRUE
    LEFT JOIN attendance_sessions s
      ON s.employee_code = e.employee_code
      AND s.status = 'IN_PROGRESS'
      AND s.check_out_time IS NULL
    GROUP BY d.department_code
    ORDER BY d.department_code
  `);

  const departments = result.rows.map((row) => ({
    departmentCode: row.departmentCode,
    activeCount: row.activeCount,
  }));
  const totalActiveEmployees = departments.reduce(
    (total, department) => total + department.activeCount,
    0
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      { totalActiveEmployees, departments },
      "Live attendance status retrieved successfully"
    )
  );
});

export const getAttendanceRecords = asyncHandler(async (req, res) => {
  const startDate = parseDate(req.query.startDate, "startDate");
  const endDate = parseDate(req.query.endDate, "endDate");
  if (startDate && endDate && startDate > endDate) {
    throw new ApiError(400, "startDate must be on or before endDate");
  }

  const departmentCode =
    typeof req.query.departmentCode === "string" ? req.query.departmentCode.trim() : "";
  const employeeCode =
    typeof req.query.employeeCode === "string" ? req.query.employeeCode.trim() : "";
  const format = req.query.format;
  if (format !== undefined && !["json", "csv"].includes(format)) {
    throw new ApiError(400, "format must be either 'json' or 'csv'");
  }

  const isCsv =
    format === "csv" ||
    (format === undefined && req.get("Accept")?.toLowerCase().includes("text/csv"));
  const filters = buildAttendanceFilters({
    startDate,
    endDate,
    departmentCode,
    employeeCode,
  });

  if (isCsv) {
    const result = await query(
      `${attendanceSelect} ${filters.whereClause}
       ORDER BY s.attendance_date DESC, s.check_in_time DESC, s.id DESC`,
      filters.values
    );
    const csvRows = result.rows.map((row) =>
      csvColumns.map(([, key]) => csvCell(row[key])).join(",")
    );
    const csv = [
      csvColumns.map(([label]) => csvCell(label)).join(","),
      ...csvRows,
    ].join("\r\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="attendance-records.csv"'
    );
    return res.status(200).send(csv);
  }

  const rawPage = req.query.page ?? "1";
  const rawLimit = req.query.limit ?? String(DEFAULT_PAGE_SIZE);
  if (!/^\d+$/.test(String(rawPage)) || Number(rawPage) < 1) {
    throw new ApiError(400, "page must be a positive integer");
  }
  if (!/^\d+$/.test(String(rawLimit)) || Number(rawLimit) < 1 || Number(rawLimit) > MAX_PAGE_SIZE) {
    throw new ApiError(400, `limit must be an integer between 1 and ${MAX_PAGE_SIZE}`);
  }

  const page = Number(rawPage);
  const limit = Number(rawLimit);
  const offset = (page - 1) * limit;
  const [countResult, recordsResult] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total_records
       FROM attendance_sessions s
       JOIN employees e ON e.employee_code = s.employee_code
       ${filters.whereClause}`,
      filters.values
    ),
    query(
      `${attendanceSelect} ${filters.whereClause}
       ORDER BY s.attendance_date DESC, s.check_in_time DESC, s.id DESC
       LIMIT $${filters.values.length + 1} OFFSET $${filters.values.length + 2}`,
      [...filters.values, limit, offset]
    ),
  ]);
  const totalRecords = countResult.rows[0].total_records;

  return res.status(200).json(
    new ApiResponse(
      200,
      recordsResult.rows,
      "Attendance records retrieved successfully",
      {
        pagination: {
          totalRecords,
          currentPage: page,
          totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
        },
      }
    )
  );
});

export const listHolidays = asyncHandler(async (_req, res) => {
  const result = await query(`
    SELECT id, holiday_date::text AS "holidayDate", description
    FROM holidays
    ORDER BY holiday_date ASC
  `);
  return res.status(200).json(
    new ApiResponse(200, result.rows, "Holidays retrieved successfully")
  );
});

export const createHoliday = asyncHandler(async (req, res) => {
  const body = req.body ?? {};
  const holidayDate = parseDate(body.holidayDate, "holidayDate");
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  if (!holidayDate) throw new ApiError(400, "holidayDate is required");
  if (!description || description.length > 200) {
    throw new ApiError(400, "description is required and must be 200 characters or fewer");
  }

  try {
    await query(
      `INSERT INTO holidays (holiday_date, description)
       VALUES ($1::date, $2)`,
      [holidayDate, description]
    );
  } catch (error) {
    if (error.code === "23505") {
      throw new ApiError(409, "A holiday is already registered for this date");
    }
    throw error;
  }

  return res.status(201).json(
    new ApiResponse(201, null, "Holiday registered successfully")
  );
});

export const createLeave = asyncHandler(async (req, res) => {
  const body = req.body ?? {};
  const employeeCode =
    typeof body.employeeCode === "string" ? body.employeeCode.trim() : "";
  const startDate = parseDate(body.startDate, "startDate");
  const endDate = parseDate(body.endDate, "endDate");
  const leaveType =
    typeof body.leaveType === "string" ? body.leaveType.trim().toUpperCase() : "";

  if (!employeeCode) throw new ApiError(400, "employeeCode is required");
  if (!startDate || !endDate) {
    throw new ApiError(400, "startDate and endDate are required");
  }
  if (startDate > endDate) {
    throw new ApiError(400, "startDate must be on or before endDate");
  }
  if (!VALID_LEAVE_TYPES.has(leaveType)) {
    throw new ApiError(400, `leaveType must be one of: ${[...VALID_LEAVE_TYPES].join(", ")}`);
  }

  const client = await getClient();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [employeeCode]);

    const employeeResult = await client.query(
      "SELECT employee_code FROM employees WHERE employee_code = $1 AND is_active = TRUE",
      [employeeCode]
    );
    if (employeeResult.rowCount === 0) {
      throw new ApiError(404, `Active employee '${employeeCode}' was not found`);
    }

    const overlapResult = await client.query(
      `SELECT id
       FROM employee_leaves
       WHERE employee_code = $1
         AND start_date <= $3::date
         AND end_date >= $2::date
       LIMIT 1`,
      [employeeCode, startDate, endDate]
    );
    if (overlapResult.rowCount > 0) {
      throw new ApiError(409, "Leave dates overlap an existing leave record");
    }

    await client.query(
      `INSERT INTO employee_leaves (
         employee_code, start_date, end_date, leave_type
       ) VALUES ($1, $2, $3, $4)`,
      [employeeCode, startDate, endDate, leaveType]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  return res.status(201).json(
    new ApiResponse(201, null, "Leave recorded successfully")
  );
});
