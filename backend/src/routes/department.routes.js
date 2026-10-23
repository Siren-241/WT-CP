import { Router } from "express";
import {
  createDepartment,
  getAllDepartments,
  getDepartmentByCode,
  updateDepartment,
  deleteDepartment,
} from "../controllers/department.controller.js";
import { verifyJWT, authorizeRoles } from "../middlewares/auth.middleware.js";
import { USER_ROLES } from "../constant.js";

const router = Router();

// All department routes require authentication
router.use(verifyJWT);

// Routes accessible to all authenticated users for reading, restricted for modifications
router
  .route("/")
  .get(getAllDepartments)
  .post(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    createDepartment
  );

router
  .route("/:departmentCode")
  .get(getDepartmentByCode)
  .put(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    updateDepartment
  )
  .delete(
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.HR_MANAGER),
    deleteDepartment
  );

export default router;
