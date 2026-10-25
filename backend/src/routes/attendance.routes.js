import { Router } from "express";
import {
  verifyFace,
  recordPings,
  checkOut,
} from "../controllers/attendance.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";

const router = Router();

// All attendance routes require user authentication
router.use(verifyJWT);

router.post("/verify-face", upload.single("image"), verifyFace);
router.post("/ping", recordPings);
router.post("/check-out", checkOut);

export default router;
