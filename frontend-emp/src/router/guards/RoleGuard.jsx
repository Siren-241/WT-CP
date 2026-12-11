import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { ROUTES } from '@router/routes';

export default function RoleGuard({ allowedRoles = [] }) {
  const { role } = useAuth();

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  return <Outlet />;
}
