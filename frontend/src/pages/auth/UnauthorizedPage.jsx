import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { ROLES } from '@config/roles';
import { useAuth } from '@auth/useAuth';
import './UnauthorizedPage.css';

export default function UnauthorizedPage() {
  const { role, logout } = useAuth();
  const navigate = useNavigate();
  const canAccessDashboard = role === ROLES.HR_MANAGER || role === ROLES.SUPER_ADMIN;

  async function handleReturnToLogin() {
    await logout();
    navigate(ROUTES.LOGIN, { replace: true });
  }

  return (
    <div className="error-page">
      <div className="error-page__code">403</div>
      <h1 className="error-page__title">Access Denied</h1>
      <p className="error-page__message">
        You don&apos;t have permission to view this page. Only HR Manager and Super Admin accounts can access the HR Dashboard.
      </p>
      {canAccessDashboard ? (
        <Link to={ROUTES.DASHBOARD} className="btn btn--primary">
          ← Back to Dashboard
        </Link>
      ) : (
        <button type="button" onClick={handleReturnToLogin} className="btn btn--primary">
          ← Back to Login
        </button>
      )}
    </div>
  );
}
