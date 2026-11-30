import { Router } from "express";
import {
  createEmployee,
  getAllEmployees,
  getEmployeeByCode,
  updateEmployee,
  deleteEmployee,
} from "../controllers/employee.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

// All employee routes require authentication
router.use(verifyJWT);

router
  .route("/")
  .get(getAllEmployees)
  .post(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    createEmployee
  );

router
  .route("/:employeeCode")
  .get(getEmployeeByCode)
  .put(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    updateEmployee
  )
  .delete(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    deleteEmployee
  );

export default router;
