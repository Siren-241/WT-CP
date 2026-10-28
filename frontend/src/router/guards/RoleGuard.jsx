import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { ROUTES } from '@router/routes';

/**
 * RoleGuard — renders children only if the current user's role
 * is included in the `allowedRoles` array.
 *
 * @param {string[]} allowedRoles - Roles permitted to access this route group.
 */
export default function RoleGuard({ allowedRoles = [] }) {
  const { role } = useAuth();

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  return <Outlet />;
}
