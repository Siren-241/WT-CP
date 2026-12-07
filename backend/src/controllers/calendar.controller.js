import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { query } from "../db/index.js";

const HOLIDAY_API_URL = "https://api.dharun.dev/v1/holidays";
const HOLIDAY_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const nationalHolidayCache = new Map();

function parseCalendarPeriod(yearValue, monthValue) {
  const yearText = yearValue === undefined ? String(new Date().getFullYear()) : String(yearValue);
  const year = Number(yearText);
  if (!/^\d{4}$/.test(yearText) || year < 2000 || year > 2100) {
    throw new ApiError(400, "year must be a four-digit year between 2000 and 2100");
  }

  if (monthValue === undefined) {
    return {
      year,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
    };
  }

  const monthText = String(monthValue);
  const month = Number(monthText);
  if (!/^\d{1,2}$/.test(monthText) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new ApiError(400, "month must be a number between 1 and 12");
  }

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    year,
    startDate: `${year}-${String(month).padStart(2, "0")}-01`,
    endDate: `${year}-${String(month).padStart(2, "0")}-${lastDay}`,
  };
}

async function getNationalHolidays(year) {
  const cached = nationalHolidayCache.get(year);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.holidays;
  }

  try {
    const response = await fetch(
      `${HOLIDAY_API_URL}/${year}?type=central_gazetted`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!response.ok) {
      throw new Error(`Holiday provider returned HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (!Array.isArray(payload.data)) {
      throw new Error("Holiday provider returned an invalid response");
    }

    const holidays = payload.data
      .filter((holiday) => holiday.states?.includes("*"))
      .map((holiday) => ({
        id: `national-${holiday.date}-${holiday.name}`,
        holidayDate: holiday.date,
        description: holiday.name,
        type: "NATIONAL",
        source: "India central gazetted calendar",
      }));

    nationalHolidayCache.set(year, {
      holidays,
      expiresAt: Date.now() + HOLIDAY_CACHE_TTL_MS,
    });
    return holidays;
  } catch (error) {
    throw new ApiError(
      502,
      `National holiday calendar is unavailable: ${error.message}`
    );
  }
}

function getSundays(startDate, endDate) {
  const sundays = [];
  const cursor = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  while (cursor <= end) {
    if (cursor.getUTCDay() === 0) {
      const date = cursor.toISOString().slice(0, 10);
      sundays.push({
        id: `sunday-${date}`,
        holidayDate: date,
        description: "Sunday",
        type: "SUNDAY",
        source: "Calendar",
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return sundays;
}

export const getHolidays = asyncHandler(async (req, res) => {
  const { year, startDate, endDate } = parseCalendarPeriod(
    req.query.year,
    req.query.month
  );
  const [nationalHolidays, manualResult] = await Promise.all([
    getNationalHolidays(year),
    query(
      `SELECT id, TO_CHAR(holiday_date, 'YYYY-MM-DD') AS "holidayDate", description
       FROM holidays
       WHERE holiday_date BETWEEN $1::date AND $2::date
       ORDER BY holiday_date, description`,
      [startDate, endDate]
    ),
  ]);

  const manualHolidays = manualResult.rows.map((holiday) => ({
    ...holiday,
    type: "MANUAL",
    source: "Factory calendar",
  }));
  const holidayData = [
    ...getSundays(startDate, endDate),
    ...nationalHolidays.filter(
      (holiday) => holiday.holidayDate >= startDate && holiday.holidayDate <= endDate
    ),
    ...manualHolidays,
  ].sort((a, b) => a.holidayDate.localeCompare(b.holidayDate) || a.type.localeCompare(b.type));

  return res.status(200).json(
    new ApiResponse(200, holidayData, "Calendar holidays retrieved successfully")
  );
});

export const createHoliday = asyncHandler(async (req, res) => {
  const holidayDate = req.body.holidayDate;
  const description = typeof req.body.description === "string"
    ? req.body.description.trim()
    : "";

  if (!isValidISODate(holidayDate)) {
    throw new ApiError(400, "holidayDate must be a valid YYYY-MM-DD date");
  }
  if (!description || description.length > 200) {
    throw new ApiError(400, "description is required and must be 200 characters or fewer");
  }

  try {
    const result = await query(
      `INSERT INTO holidays (holiday_date, description)
       VALUES ($1::date, $2)
       RETURNING id, TO_CHAR(holiday_date, 'YYYY-MM-DD') AS "holidayDate", description`,
      [holidayDate, description]
    );
    return res.status(201).json(
      new ApiResponse(201, result.rows[0], "Holiday registered successfully")
    );
  } catch (error) {
    if (error.code === "23505") {
      throw new ApiError(409, "A holiday is already registered for this date");
    }
    throw error;
  }
});

function isValidISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
