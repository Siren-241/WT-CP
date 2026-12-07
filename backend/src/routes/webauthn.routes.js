import { Router } from "express";
import {
  createAuthenticationOptions,
  createRegistrationOptions,
  getPasskeyEnrollments,
  verifyAuthentication,
  verifyRegistration,
} from "../controllers/webauthn.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();
const hrOnly = authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER);

router.post("/authentication/options", createAuthenticationOptions);
router.post("/authentication/verify", verifyAuthentication);

router.get("/enrollments", verifyJWT, hrOnly, getPasskeyEnrollments);
router.post("/registration/options", verifyJWT, hrOnly, createRegistrationOptions);
router.post("/registration/verify", verifyJWT, hrOnly, verifyRegistration);

export default router;
