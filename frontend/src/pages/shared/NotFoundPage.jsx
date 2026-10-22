import { Link } from 'react-router-dom';
import { ROUTES } from '@router/routes';
import '../auth/UnauthorizedPage.css';

export default function NotFoundPage() {
  return (
    <div className="error-page">
      <div className="error-page__code">404</div>
      <h1 className="error-page__title">Page Not Found</h1>
      <p className="error-page__message">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <Link to={ROUTES.DASHBOARD} className="btn btn--primary">
        ← Go to Dashboard
      </Link>
    </div>
  );
}
