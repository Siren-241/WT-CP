import { ApiError } from "../utils/ApiError.js";
import { HARDWARE_CONFIG } from "../constant.js";

/**
 * Middleware to authenticate hardware terminal requests.
 * Validates the X-Hardware-Token header against the configured secret.
 */
export const verifyHardwareToken = (req, _, next) => {
  if (!HARDWARE_CONFIG.SECRET_TOKEN) {
    throw new ApiError(503, "Hardware authentication is not configured");
  }

  const token = req.header("X-Hardware-Token");

  if (!token) {
    throw new ApiError(401, "Unauthorized: X-Hardware-Token header is missing");
  }

  if (token !== HARDWARE_CONFIG.SECRET_TOKEN) {
    throw new ApiError(401, "Unauthorized: Invalid hardware token");
  }

  next();
};
