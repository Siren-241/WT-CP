import { Router } from "express";
import { getPayrollSummary } from "../controllers/payroll.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyJWT);

router.get("/summary", getPayrollSummary);

export default router;
