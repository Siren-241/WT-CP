import { Router } from "express";
import {
  loginUser,
  registerUser,
  refreshAccessToken,
  changeCurrentPassword,
  logoutUser,
  getCurrentUser,
} from "../controllers/auth.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

// Public routes
router
  .route("/register")
  .post(
    verifyJWT,
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    registerUser
  );
router.route("/login").post(loginUser);
router.route("/refresh").post(refreshAccessToken);
router.route("/refresh-token").post(refreshAccessToken);

// Secured routes
router.route("/change-password").post(verifyJWT, changeCurrentPassword);
router.route("/logout").post(verifyJWT, logoutUser);
router.route("/me").get(verifyJWT, getCurrentUser);

export default router;
