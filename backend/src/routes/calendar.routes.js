import { Router } from "express";
import { createHoliday, listHolidays } from "../controllers/reporting.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

router.use(verifyJWT);
router.use(authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER));

router.get("/holidays", listHolidays);
router.post("/holidays", createHoliday);

export default router;
