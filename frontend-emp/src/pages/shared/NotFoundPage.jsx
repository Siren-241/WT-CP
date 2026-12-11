import { Link } from 'react-router-dom';
import { Compass } from '@phosphor-icons/react';
import { ROUTES } from '@router/routes';
import '@pages/auth/AuthPages.css';

export default function NotFoundPage() {
  return (
    <main className="auth-status-page">
      <section className="auth-status-card section-enter">
        <div style={{ color: 'var(--color-primary)', display: 'inline-flex' }}>
          <Compass size={32} aria-hidden="true" />
        </div>
        <h1>Page not found</h1>
        <p>The requested employee portal page does not exist or has moved.</p>
        <div className="auth-status-card__actions">
          <Link to={ROUTES.EMPLOYEE.DASHBOARD} className="ui-btn ui-btn--primary">
            Back to Dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
