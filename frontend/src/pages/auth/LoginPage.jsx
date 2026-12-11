import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { useNotification } from '@context/NotificationContext';
import { parseApiError } from '@utils/errorHandler';
import { ROUTES } from '@router/routes';
import { ROLES } from '@config/roles';
import FormInput from '@components/forms/FormInput';
import Spinner from '@components/feedback/Spinner';
import { Building2 } from 'lucide-react';
import './LoginPage.css';

export default function LoginPage() {
  const { login, logout } = useAuth();
  const { notify }  = useNotification();
  const navigate    = useNavigate();
  const location    = useLocation();
  const from        = location.state?.from?.pathname;

  const [form, setForm]       = useState({ email: '', password: '' });
  const [errors, setErrors]   = useState({});
  const [isLoading, setLoading] = useState(false);

  function validate() {
    const errs = {};
    if (!form.email)    errs.email    = 'Employee Code or Email is required';
    if (!form.password) errs.password = 'Password is required';
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    setErrors({});
    try {
      const loggedInUser = await login(form);
      const isAuthorizedRole =
        loggedInUser?.role === ROLES.HR_MANAGER ||
        loggedInUser?.role === ROLES.SUPER_ADMIN;

      if (!isAuthorizedRole) {
        await logout();
        const deniedMsg = 'Access denied: Employee accounts cannot sign in to the HR Dashboard.';
        setErrors({ form: deniedMsg });
        notify.error(deniedMsg);
        return;
      }

      const isSuperAdmin = loggedInUser?.role === ROLES.SUPER_ADMIN;

      // Role-based target redirect
      let targetRoute = isSuperAdmin ? ROUTES.ADMIN.SYSTEM_SETTINGS : ROUTES.DASHBOARD;
      if (from && from !== ROUTES.LOGIN && from !== ROUTES.UNAUTHORIZED && from !== '/') {
        targetRoute = from;
      }

      notify.success(`Welcome back, ${loggedInUser?.name || 'User'}!`);
      navigate(targetRoute, { replace: true });
    } catch (err) {
      notify.error(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      {/* Background glow orbs */}
      <div className="login-page__orb login-page__orb--1" aria-hidden />
      <div className="login-page__orb login-page__orb--2" aria-hidden />

      <div className="login-card animate-fade-in">
        {/* Logo */}
        <div className="login-card__logo">
          <span className="login-card__logo-icon">
            <Building2 size={20} />
          </span>
          <span className="login-card__logo-text">HR Dashboard</span>
        </div>

        <h1 className="login-card__title">Welcome back</h1>
        <p className="login-card__subtitle">Sign in to your account to continue</p>

        <form className="login-card__form" onSubmit={handleSubmit} noValidate>
          {errors.form && (
            <div
              role="alert"
              style={{
                background: 'rgba(244, 63, 94, 0.1)',
                border: '1px solid rgba(244, 63, 94, 0.35)',
                color: '#be123c',
                borderRadius: 'var(--radius-md)',
                padding: '10px 12px',
                fontSize: '13px',
                fontWeight: 500,
              }}
            >
              {errors.form}
            </div>
          )}
          <FormInput
            id="email"
            label="Employee Code or Email"
            type="text"
            placeholder=""
            autoComplete="username"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            error={errors.email}
            required
          />
          <FormInput
            id="password"
            label="Password"
            type="password"
            placeholder=""
            autoComplete="current-password"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            error={errors.password}
            required
          />

          <button
            id="login-submit-btn"
            type="submit"
            className="btn btn--primary btn--lg login-card__submit"
            disabled={isLoading}
          >
            {isLoading ? <Spinner size="sm" /> : null}
            {isLoading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="login-card__footer">
          HR Dashboard · Secure Access Portal
        </p>
      </div>
    </div>
  );
}
