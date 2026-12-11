import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { PORTAL_ALLOWED_ROLES } from '@config/roles';
import { ROUTES } from './routes';
import ProtectedRoute from './guards/ProtectedRoute';
import RoleGuard from './guards/RoleGuard';
import GuestRoute from './guards/GuestRoute';

import LoginPage from '@pages/auth/LoginPage';
import UnauthorizedPage from '@pages/auth/UnauthorizedPage';
import NotFoundPage from '@pages/shared/NotFoundPage';
import EmployeeLayout from '@components/layout/EmployeeLayout';

const DashboardPage = lazy(() => import('@pages/employee/DashboardPage'));
const PastAttendancePage = lazy(() => import('@pages/employee/PastAttendancePage'));
const LeavesPage = lazy(() => import('@pages/employee/LeavesPage'));
const SalaryPage = lazy(() => import('@pages/employee/SalaryPage'));
const ProfilePage = lazy(() => import('@pages/employee/ProfilePage'));

function PageFallback() {
  return (
    <div style={{ padding: 'var(--space-6)', color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
      Loading workspace...
    </div>
  );
}

function withSuspense(node) {
  return <Suspense fallback={<PageFallback />}>{node}</Suspense>;
}

const router = createBrowserRouter([
  { path: '/', element: <Navigate to={ROUTES.EMPLOYEE.DASHBOARD} replace /> },

  {
    element: <GuestRoute />,
    children: [{ path: ROUTES.LOGIN, element: <LoginPage /> }],
  },

  { path: ROUTES.UNAUTHORIZED, element: <UnauthorizedPage /> },
  { path: ROUTES.NOT_FOUND, element: <NotFoundPage /> },

  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <RoleGuard allowedRoles={PORTAL_ALLOWED_ROLES} />,
        children: [
          {
            path: ROUTES.EMPLOYEE.ROOT,
            element: <EmployeeLayout />,
            children: [
              { index: true, element: <Navigate to={ROUTES.EMPLOYEE.DASHBOARD} replace /> },
              { path: ROUTES.EMPLOYEE.DASHBOARD, element: withSuspense(<DashboardPage />) },
              { path: ROUTES.EMPLOYEE.ATTENDANCE, element: withSuspense(<PastAttendancePage />) },
              { path: ROUTES.EMPLOYEE.LEAVES, element: withSuspense(<LeavesPage />) },
              { path: ROUTES.EMPLOYEE.SALARY, element: withSuspense(<SalaryPage />) },
              { path: ROUTES.EMPLOYEE.PROFILE, element: withSuspense(<ProfilePage />) },
            ],
          },
        ],
      },
    ],
  },

  { path: '*', element: <Navigate to={ROUTES.NOT_FOUND} replace /> },
  ],
  {
    future: {
      v7_relativeSplatPath: true,
    },
  }
);

export default function AppRouter() {
  return <RouterProvider router={router} future={{ v7_startTransition: true }} />;
}
