import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { ROUTES } from '@router/routes';
import Spinner from '@components/feedback/Spinner';

/**
 * ProtectedRoute — redirects unauthenticated users to /login.
 * Preserves the attempted URL so we can redirect back post-login.
 */
export default function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="full-page-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  return <Outlet />;
}
