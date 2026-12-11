import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { ROUTES } from '@router/routes';
import { PORTAL_ALLOWED_ROLES } from '@config/roles';

export default function GuestRoute() {
  const { isAuthenticated, isLoading, role } = useAuth();

  if (isLoading) return null;

  if (isAuthenticated) {
    if (PORTAL_ALLOWED_ROLES.includes(role)) {
      return <Navigate to={ROUTES.EMPLOYEE.DASHBOARD} replace />;
    }
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  return <Outlet />;
}
