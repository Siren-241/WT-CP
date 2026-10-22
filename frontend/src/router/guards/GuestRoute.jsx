import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { ROUTES } from '@router/routes';

/**
 * GuestRoute — redirects authenticated users away from public pages
 * (e.g., /login) back to the dashboard.
 */
export default function GuestRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return null;

  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  return <Outlet />;
}
