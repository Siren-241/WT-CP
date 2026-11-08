import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { ROLES } from '@config/roles';
import { ROUTES } from './routes';

// Guards
import ProtectedRoute  from './guards/ProtectedRoute';
import RoleGuard       from './guards/RoleGuard';
import GuestRoute      from './guards/GuestRoute';

// Auth pages
import LoginPage       from '@pages/auth/LoginPage';
import UnauthorizedPage from '@pages/auth/UnauthorizedPage';

// Shared pages
import DashboardPage   from '@pages/shared/DashboardPage';
import NotFoundPage    from '@pages/shared/NotFoundPage';

// HR module
import HRLayout              from '@pages/hr/HRLayout';
import EmployeeListPage      from '@pages/hr/employees/EmployeeListPage';
import EmployeeDetailPage    from '@pages/hr/employees/EmployeeDetailPage';
import EmployeeCreatePage    from '@pages/hr/employees/EmployeeCreatePage';
import EmployeeEditPage      from '@pages/hr/employees/EmployeeEditPage';
import DepartmentListPage    from '@pages/hr/departments/DepartmentListPage';
import DepartmentFormPage    from '@pages/hr/departments/DepartmentFormPage';
import ShiftListPage         from '@pages/hr/shifts/ShiftListPage';
import ShiftAssignPage       from '@pages/hr/shifts/ShiftAssignPage';
import ExportPage            from '@pages/hr/export/ExportPage';
import LeaveDashboardPage    from '@pages/hr/leave/LeaveDashboardPage';
import LeaveRequestsPage     from '@pages/hr/leave/LeaveRequestsPage';
import LeavePolicyPage       from '@pages/hr/leave/LeavePolicyPage';
import EmployeeLeaveDetailsPage from '@pages/hr/leave/EmployeeLeaveDetailsPage';

// Admin module
import AdminLayout           from '@pages/admin/AdminLayout';
import SystemSettingsPage    from '@pages/admin/settings/SystemSettingsPage';
import UserManagementPage    from '@pages/admin/settings/UserManagementPage';
import AuditLogPage          from '@pages/admin/settings/AuditLogPage';

const HR_ROLES    = [ROLES.HR_MANAGER, ROLES.SUPER_ADMIN];
const ADMIN_ROLES = [ROLES.SUPER_ADMIN];

const router = createBrowserRouter([
  // ── Redirect root to dashboard ──────────────────────────
  { path: '/', element: <Navigate to={ROUTES.DASHBOARD} replace /> },

  // ── Public / guest routes ──────────────────────────────
  {
    element: <GuestRoute />,
    children: [
      { path: ROUTES.LOGIN, element: <LoginPage /> },
    ],
  },

  // ── Error pages (always accessible) ──────────────────
  { path: ROUTES.UNAUTHORIZED, element: <UnauthorizedPage /> },
  { path: ROUTES.NOT_FOUND,    element: <NotFoundPage /> },

  // ── Protected routes (must be authenticated) ─────────
  {
    element: <ProtectedRoute />,
    children: [
      { path: ROUTES.DASHBOARD, element: <DashboardPage /> },

      // ── HR Module ──────────────────────────────────────
      {
        element: <RoleGuard allowedRoles={HR_ROLES} />,
        children: [
          {
            path: ROUTES.HR.ROOT,
            element: <HRLayout />,
            children: [
              { index: true,                           element: <Navigate to={ROUTES.HR.EMPLOYEES} replace /> },
              { path: 'dashboard',                     element: <Navigate to={ROUTES.DASHBOARD} replace /> },
              { path: ROUTES.HR.EMPLOYEES,             element: <EmployeeListPage /> },
              { path: ROUTES.HR.EMPLOYEE_CREATE,       element: <EmployeeCreatePage /> },
              { path: ROUTES.HR.EMPLOYEE_DETAIL,       element: <EmployeeDetailPage /> },
              { path: ROUTES.HR.EMPLOYEE_EDIT,         element: <EmployeeEditPage /> },
              { path: ROUTES.HR.DEPARTMENTS,           element: <DepartmentListPage /> },
              { path: ROUTES.HR.DEPARTMENT_FORM,       element: <DepartmentFormPage /> },
              { path: ROUTES.HR.SHIFTS,                element: <ShiftListPage /> },
              { path: '/hr/shifts/calendar',           element: <Navigate to={ROUTES.HR.SHIFTS} replace /> },
              { path: ROUTES.HR.SHIFT_ASSIGN,          element: <ShiftAssignPage /> },
              { path: ROUTES.HR.EXPORT,                element: <ExportPage /> },
              { path: ROUTES.HR.LEAVE,                 element: <LeaveDashboardPage /> },
              { path: ROUTES.HR.LEAVE_REQUESTS,        element: <LeaveRequestsPage /> },
              { element: <RoleGuard allowedRoles={ADMIN_ROLES} />, children: [
                { path: ROUTES.HR.LEAVE_POLICY,          element: <LeavePolicyPage /> },
              ] },
              { path: ROUTES.HR.EMPLOYEE_LEAVE,         element: <EmployeeLeaveDetailsPage /> },
            ],
          },
        ],
      },

      // ── Admin Module ───────────────────────────────────
      {
        element: <RoleGuard allowedRoles={ADMIN_ROLES} />,
        children: [
          {
            path: ROUTES.ADMIN.ROOT,
            element: <AdminLayout />,
            children: [
              { index: true,                              element: <Navigate to={ROUTES.ADMIN.SYSTEM_SETTINGS} replace /> },
              { path: ROUTES.ADMIN.SYSTEM_SETTINGS,      element: <SystemSettingsPage /> },
              { path: ROUTES.ADMIN.USER_MANAGEMENT,      element: <UserManagementPage /> },
              { path: ROUTES.ADMIN.AUDIT_LOGS,           element: <AuditLogPage /> },
            ],
          },
        ],
      },
    ],
  },

  // ── Catch-all 404 ──────────────────────────────────────
  { path: '*', element: <Navigate to={ROUTES.NOT_FOUND} replace /> },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
