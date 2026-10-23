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

export const COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
});
