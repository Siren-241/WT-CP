import { Link } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import './UnauthorizedPage.css';

export default function UnauthorizedPage() {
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
