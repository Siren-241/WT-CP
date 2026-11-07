import { Router } from "express";
import {
  verifyFace,
  recordPings,
  checkOut,
  overrideSession,
  getSessionAuditLog,
} from "../controllers/attendance.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

// All attendance routes require user authentication
router.use(verifyJWT);

router.post("/verify-face", upload.single("image"), verifyFace);
router.post("/ping", recordPings);
router.post("/check-out", checkOut);

// System Maintenance & Audit (HR & Admin only)
router.post(
  "/sessions/:id/override",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  overrideSession
);
router.get(
  "/sessions/:id/audit-log",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  getSessionAuditLog
);

export default router;
