import { Router } from "express";
import {
  verifyFace,
  recordPings,
  checkOut,
  getRecentAttendance,
  recordManualAttendance,
  updateAttendanceSession,
  getLiveAttendanceStatus,
  getAttendanceRecords,
  getEmployeeLeaves,
  createEmployeeLeave,
  reviewEmployeeLeave,
  deleteEmployeeLeave,
} from "../controllers/attendance.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";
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
router.get("/records", getAttendanceRecords);
router.get("/leaves", getEmployeeLeaves);
router.post("/leaves", createEmployeeLeave);
router.patch(
  "/leaves/:leaveId/review",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  reviewEmployeeLeave
);
router.delete("/leaves/:leaveId", deleteEmployeeLeave);
router.post("/verify-face", upload.single("image"), verifyFace);
router.post("/ping", recordPings);
router.post("/check-out", checkOut);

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
