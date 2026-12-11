import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Factory, CheckCircle, IdentificationBadge, LockKey } from '@phosphor-icons/react';
import { useAuth } from '@auth/useAuth';
import { ENV } from '@config/env';
import { PORTAL_ALLOWED_ROLES } from '@config/roles';
import { ROUTES } from '@router/routes';
import { parseApiError } from '@utils/errorHandler';
import Button from '@components/Button';
import Banner from '@components/Banner';
import { Input } from '@components/FormControls';
import './AuthPages.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const next = {};
    if (!identifier.trim()) next.identifier = 'Enter your employee code or work email.';
    if (!password) next.password = 'Enter your password.';
    return next;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const user = await login({ employeeCode: identifier.trim(), password });
      if (!PORTAL_ALLOWED_ROLES.includes(user?.role)) {
        navigate(ROUTES.UNAUTHORIZED, { replace: true });
        return;
      }

      const target =
        fromPath &&
        fromPath.startsWith('/employee') &&
        fromPath !== ROUTES.LOGIN
          ? fromPath
          : ROUTES.EMPLOYEE.DASHBOARD;

      navigate(target, { replace: true });
    } catch (error) {
      setSubmitError(parseApiError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-screen">
      <aside className="auth-screen__aside">
        <div className="auth-screen__brand">
          <span className="auth-screen__brand-mark" aria-hidden="true">
            <Factory size={20} weight="bold" />
          </span>
          <span>Factory Smart Attendance</span>
        </div>

        <div>
          <h1 className="auth-screen__headline">Employee Self-Service Portal</h1>
          <p className="auth-screen__lead">
            Clock in for your assigned shift, review attendance logs, manage leave requests, and check monthly salary estimates.
          </p>
        </div>

        <ul className="auth-screen__checklist">
          <li>
            <CheckCircle size={18} weight="fill" aria-hidden="true" />
            <span>Verified web check-in and live shift timer</span>
          </li>
          <li>
            <CheckCircle size={18} weight="fill" aria-hidden="true" />
            <span>Past attendance records with CSV export</span>
          </li>
          <li>
            <CheckCircle size={18} weight="fill" aria-hidden="true" />
            <span>Leave requests, holiday calendar, and payslip view</span>
          </li>
        </ul>
      </aside>

      <main className="auth-screen__panel-wrap">
        <section className="auth-card section-enter" aria-labelledby="login-heading">
          <div>
            <h2 id="login-heading" className="auth-card__title">Sign in to your account</h2>
            <p className="auth-card__subtitle">
              Use your assigned employee code or registered work email.
            </p>
          </div>

          {submitError && (
            <Banner tone="danger" title="Sign in failed">
              {submitError}
            </Banner>
          )}

          <form className="auth-card__form" onSubmit={handleSubmit} noValidate>
            <Input
              id="login-identifier"
              label="Employee Code or Email"
              type="text"
              autoComplete="username"
              placeholder="e.g. EMP-9402"
              leftIcon={<IdentificationBadge size={18} />}
              required
              value={identifier}
              error={errors.identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (errors.identifier) setErrors((p) => ({ ...p, identifier: '' }));
              }}
            />

            <Input
              id="login-password"
              label="Password"
              type="password"
              autoComplete="current-password"
              leftIcon={<LockKey size={18} />}
              required
              value={password}
              error={errors.password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((p) => ({ ...p, password: '' }));
              }}
            />

            <Button type="submit" loading={submitting} style={{ width: '100%', marginTop: 'var(--space-2)' }}>
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          {ENV.DEMO_MODE && (
            <div className="auth-demo-box">
              <div className="auth-demo-box__title">UI Preview Credentials (Demo Mode)</div>
              <div className="auth-demo-box__list">
                <div>
                  Employee: <span className="mono">EMP-9402</span> / <span className="mono">Password@123</span>
                </div>
                <div>
                  HR Self-Service: <span className="mono">HR-101</span> / <span className="mono">Password@123</span>
                </div>
              </div>
              <div className="auth-demo-box__actions">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIdentifier('EMP-9402');
                    setPassword('Password@123');
                    setErrors({});
                    setSubmitError('');
                  }}
                >
                  Fill Employee
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIdentifier('HR-101');
                    setPassword('Password@123');
                    setErrors({});
                    setSubmitError('');
                  }}
                >
                  Fill HR Manager
                </Button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
