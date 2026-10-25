import { Router } from "express";
import {
  recordBiometricPunch,
  recordHeartbeat,
} from "../controllers/hardware.controller.js";
import { verifyHardwareToken } from "../middlewares/hardwareAuth.middleware.js";

const router = Router();

// All hardware routes require valid hardware token
router.use(verifyHardwareToken);

router.post("/biometric-punch", recordBiometricPunch);
router.post("/heartbeat", recordHeartbeat);

export default router;
