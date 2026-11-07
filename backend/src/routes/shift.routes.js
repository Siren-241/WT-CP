import { Router } from "express";
import {
  createShift,
  getAllShifts,
  getShiftById,
  updateShift,
  deleteShift,
  assignShiftEmployees,
} from "../controllers/shift.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

// All shift endpoints require authentication
router.use(verifyJWT);

// Shifts routes
router
  .route("/")
  .get(getAllShifts)
  .post(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    createShift
  );

router
  .route("/:id/assign")
  .post(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    assignShiftEmployees
  );

router
  .route("/:id")
  .get(getShiftById)
  .put(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    updateShift
  )
  .delete(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    deleteShift
  );

export default router;
