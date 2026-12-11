import { Router } from "express";
import { createHoliday, getHolidays } from "../controllers/calendar.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

router.use(verifyJWT);

router.get("/holidays", getHolidays);
router.post(
  "/holidays",
  authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
  createHoliday
);

export default router;
