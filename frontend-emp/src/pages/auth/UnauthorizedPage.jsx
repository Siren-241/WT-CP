import { useNavigate } from 'react-router-dom';
import { ShieldWarning, SignOut, ArrowSquareOut } from '@phosphor-icons/react';
import { useAuth } from '@auth/useAuth';
import { ENV } from '@config/env';
import { ROUTES } from '@router/routes';
import Button from '@components/Button';
import './AuthPages.css';

export default function UnauthorizedPage() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await logout();
    navigate(ROUTES.LOGIN, { replace: true });
  }

  return (
    <main className="auth-status-page">
      <section className="auth-status-card section-enter">
        <div style={{ color: 'var(--color-coral-text)', display: 'inline-flex' }}>
          <ShieldWarning size={32} aria-hidden="true" />
        </div>
        <h1>Access restricted</h1>
        <p>
          This self-service portal is restricted to verified employee accounts
          {user?.employeeCode ? ` (${user.employeeCode}, role ${role || 'UNKNOWN'})` : ''}. HR and administrative management actions remain in the HR Portal.
        </p>

        <div className="auth-status-card__actions">
          <a
            href={ENV.HR_PORTAL_URL}
            className="ui-btn ui-btn--primary"
            rel="noreferrer"
          >
            <ArrowSquareOut size={18} aria-hidden="true" />
            Open HR &amp; Admin Portal
          </a>
          <Button variant="secondary" onClick={handleSignOut}>
            <SignOut size={18} aria-hidden="true" />
            Switch Account
          </Button>
        </div>
      </section>
    </main>
  );
}
