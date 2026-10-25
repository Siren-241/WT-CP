export const DB_NAME = "postgres";

export const USER_ROLES = Object.freeze({
  SUPER_ADMIN: "SUPER_ADMIN",
  HR_MANAGER: "HR_MANAGER",
  SUPERVISOR: "SUPERVISOR",
  EMPLOYEE: "EMPLOYEE",
});

export const SALARY_TYPES = Object.freeze({
  MONTHLY: "MONTHLY",
  HOURLY: "HOURLY",
});

export const SESSION_SOURCES = Object.freeze({
  WEB: "WEB",
  MOBILE: "MOBILE",
  HARDWARE: "HARDWARE",
});

export const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: "PRESENT",
  HALF_DAY: "HALF_DAY",
  ABSENT: "ABSENT",
  ON_LEAVE: "ON_LEAVE",
  IN_PROGRESS: "IN_PROGRESS",
  REQUIRES_HR_REVIEW: "REQUIRES_HR_REVIEW",
});

export const TRACKING_STATES = Object.freeze({
  WORKING: "WORKING",
  MOVING_AROUND: "MOVING_AROUND",
  BOUNDARY_CASE: "BOUNDARY_CASE",
  LEFT_WORK: "LEFT_WORK",
});

export const HARDWARE_CONFIG = Object.freeze({
  SECRET_TOKEN: process.env.HARDWARE_SECRET_TOKEN || "factory_hw_secret_key_2026",
});

export const COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
});
