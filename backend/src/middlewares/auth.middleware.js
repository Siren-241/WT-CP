import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { UserModel } from "../models/user.model.js";

export const verifyJWT = asyncHandler(async (req, _, next) => {
  const authHeader = req.header("Authorization");
  let token;

  if (authHeader) {
    token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      throw new ApiError(401, "Unauthorized request: Empty Bearer token provided");
    }
  } else if (req.cookies?.token) {
    token = req.cookies.token;
  }

  if (!token) {
    throw new ApiError(401, "Unauthorized request: No token provided");
  }

  let decodedToken;
  try {
    decodedToken = UserModel.verifyAccessToken(token);
  } catch (error) {
    throw new ApiError(401, error?.message || "Invalid access token");
  }

  const user = await UserModel.findByEmployeeCode(decodedToken.employeeCode);

  if (!user) {
    throw new ApiError(401, "Invalid access token: user does not exist");
  }

  if (!user.is_active) {
    throw new ApiError(403, "User account has been deactivated");
  }

  // Remove sensitive fields
  delete user.password_hash;
  req.user = user;
  next();
});

export const authorizeRoles = (...roles) => {
  return (req, _, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new ApiError(
        403,
        `Role '${req.user?.role}' is not authorized to access this resource`
      );
    }
    next();
  };
};
