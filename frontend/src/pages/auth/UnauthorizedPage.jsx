import { Link, Navigate } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import { ROLES } from '@config/roles';
import { useAuth } from '@auth/useAuth';
import Spinner from '@components/feedback/Spinner';
import './UnauthorizedPage.css';

export default function UnauthorizedPage() {
  const { isAuthenticated, isLoading, role } = useAuth();

  if (isLoading) {
    return <div className="full-page-center"><Spinner size="lg" /></div>;
  }

  if (
    isAuthenticated &&
    [ROLES.HR_MANAGER, ROLES.SUPER_ADMIN].includes(role)
  ) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  return (
    <div className="error-page">
      <div className="error-page__code">403</div>
      <h1 className="error-page__title">Access Denied</h1>
      <p className="error-page__message">
        You don&apos;t have permission to view this page. Please contact your administrator if you believe this is an error.
      </p>
      <Link to={ROUTES.DASHBOARD} className="btn btn--primary">
        ← Back to Dashboard
      </Link>
    </div>
  );
}
