import { Router } from "express";
import {
  getRecentAttendance,
  recordManualAttendance,
  updateAttendanceSession,
} from "../controllers/attendance.controller.js";
import {
  createLeave,
  getAttendanceRecords,
  getLiveAttendanceStatus,
} from "../controllers/reporting.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

// All attendance routes require user authentication
router.use(verifyJWT);

router.get("/recent", getRecentAttendance);
router.get(
  "/live-status",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  getLiveAttendanceStatus
);
router.get(
  "/records",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  getAttendanceRecords
);
router.post(
  "/leaves",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  createLeave
);

// Manual attendance management for HR and Admins
router.post(
  "/manual",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  recordManualAttendance
);
router.put(
  "/:sessionId",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  updateAttendanceSession
);

export default router;
