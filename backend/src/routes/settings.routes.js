import { Router } from "express";
import {
  getSystemSettings,
  updateSystemSettings,
} from "../controllers/settings.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

// All settings routes require authentication
router.use(verifyJWT);

router
  .route("/")
  .get(authorizeRoles(USER_ROLES.SUPER_ADMIN), getSystemSettings)
  .put(
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    updateSystemSettings
  );

export default router;
