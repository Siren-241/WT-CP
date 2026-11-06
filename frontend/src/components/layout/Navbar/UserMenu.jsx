import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@auth/useAuth';
import { useClickOutside } from '@hooks/useClickOutside';
import { useNotification } from '@context/NotificationContext';
import { ROUTES } from '@router/routes';
import authService from '@api/authService';
import Avatar from '@components/common/Avatar';
import Modal from '@components/feedback/Modal';
import { LogOut, Sliders, Shield, ChevronDown, KeyRound, Lock, Eye, EyeOff } from 'lucide-react';
import './UserMenu.css';

export default function UserMenu({ user }) {
  const [open, setOpen] = useState(false);
  const { logout } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();
  const ref = useRef(null);

  // Change password modal state
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [changeForm, setChangeForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useClickOutside(ref, () => setOpen(false));

  const userName = user?.name || 'Sarah Miller';
  const userRole = user?.role || 'HR_MANAGER';
  const userEmail = user?.email || 'sarah.hr@factory.internal';

  async function handleLogout() {
    await logout();
    navigate(ROUTES.LOGIN, { replace: true });
  }

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!changeForm.currentPassword) {
      errs.currentPassword = 'Current password is required';
    }
    if (!changeForm.newPassword || changeForm.newPassword.length < 6) {
      errs.newPassword = 'New password must be at least 6 characters long';
    }
    if (changeForm.newPassword !== changeForm.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.changePassword({
        currentPassword: changeForm.currentPassword,
        newPassword: changeForm.newPassword,
      });
      notify.success('Your password has been changed successfully.');
      setIsChangePasswordOpen(false);
      setChangeForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setFormErrors({});
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update password';
      setFormErrors({ general: msg });
      notify.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="user-menu" ref={ref}>
        <button
          id="user-menu-trigger"
          className="user-menu__trigger"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="true"
          aria-expanded={open}
        >
          <Avatar name={userName} size="sm" />
          <div className="user-menu__header-text">
            <span className="user-menu__name">{userName}</span>
            <span className="user-menu__role-sub">{userRole}</span>
          </div>
          <ChevronDown size={14} className="user-menu__chevron" />
        </button>

        {open && (
          <div className="user-menu__dropdown animate-fade-in">
            <div className="user-menu__info">
              <p className="user-menu__info-name">{userName}</p>
              <p className="user-menu__info-email">{userEmail}</p>
              <span className="user-menu__badge">
                <Shield size={12} /> {userRole}
              </span>
            </div>

            <div className="user-menu__divider" />

            {userRole === 'SUPER_ADMIN' ? (
              <button
                className="user-menu__item"
                onClick={() => {
                  setOpen(false);
                  navigate(ROUTES.ADMIN.SYSTEM_SETTINGS);
                }}
              >
                <Sliders size={15} />
                <span>Plant Settings</span>
              </button>
            ) : (
              <button
                className="user-menu__item"
                onClick={() => {
                  setOpen(false);
                  navigate(ROUTES.HR.EXPORT);
                }}
              >
                <Sliders size={15} />
                <span>Reports &amp; Export</span>
              </button>
            )}

            <button
              id="change-password-trigger"
              className="user-menu__item"
              onClick={() => {
                setOpen(false);
                setChangeForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                setFormErrors({});
                setIsChangePasswordOpen(true);
              }}
            >
              <KeyRound size={15} />
              <span>Change Password</span>
            </button>

            <div className="user-menu__divider" />

            <button id="logout-btn" className="user-menu__item user-menu__item--danger" onClick={handleLogout}>
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>

      {/* Change Password Modal */}
      <Modal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        title="Change Your Password"
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setIsChangePasswordOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="change-password-form"
              className="btn btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Updating...' : 'Update Password'}
            </button>
          </>
        }
      >
        <form
          id="change-password-form"
          onSubmit={handleChangePasswordSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
          noValidate
        >
          {formErrors.general && (
            <div style={{
              padding: '8px 12px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: 'var(--radius-md)',
              color: '#f87171',
              fontSize: '12px',
            }}>
              {formErrors.general}
            </div>
          )}

          <div>
            <label className="form-label">
              Current Password <span className="text-rose">*</span>
            </label>
            <div className="input-with-icon" style={{ position: 'relative' }}>
              <Lock size={15} className="input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                className={`form-input has-icon ${formErrors.currentPassword ? 'form-input--error' : ''}`}
                value={changeForm.currentPassword}
                onChange={(e) => {
                  setChangeForm((p) => ({ ...p, currentPassword: e.target.value }));
                  if (formErrors.currentPassword) setFormErrors((p) => ({ ...p, currentPassword: null }));
                }}
                placeholder="Enter existing password"
                required
              />
            </div>
            {formErrors.currentPassword && <span className="form-error">{formErrors.currentPassword}</span>}
          </div>

          <div>
            <label className="form-label">
              New Password <span className="text-rose">*</span>
            </label>
            <div className="input-with-icon" style={{ position: 'relative' }}>
              <Lock size={15} className="input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                className={`form-input has-icon ${formErrors.newPassword ? 'form-input--error' : ''}`}
                value={changeForm.newPassword}
                onChange={(e) => {
                  setChangeForm((p) => ({ ...p, newPassword: e.target.value }));
                  if (formErrors.newPassword) setFormErrors((p) => ({ ...p, newPassword: null }));
                }}
                placeholder="Min. 6 characters"
                required
              />
            </div>
            {formErrors.newPassword && <span className="form-error">{formErrors.newPassword}</span>}
          </div>

          <div>
            <label className="form-label">
              Confirm New Password <span className="text-rose">*</span>
            </label>
            <div className="input-with-icon" style={{ position: 'relative' }}>
              <Lock size={15} className="input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                className={`form-input has-icon ${formErrors.confirmPassword ? 'form-input--error' : ''}`}
                value={changeForm.confirmPassword}
                onChange={(e) => {
                  setChangeForm((p) => ({ ...p, confirmPassword: e.target.value }));
                  if (formErrors.confirmPassword) setFormErrors((p) => ({ ...p, confirmPassword: null }));
                }}
                placeholder="Re-type new password"
                required
              />
            </div>
            {formErrors.confirmPassword && <span className="form-error">{formErrors.confirmPassword}</span>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
            <input
              type="checkbox"
              id="show-change-passwords-toggle"
              checked={showPassword}
              onChange={(e) => setShowPassword(e.target.checked)}
              style={{ cursor: 'pointer' }}
            />
            <label htmlFor="show-change-passwords-toggle" style={{ fontSize: '12px', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>
              Show passwords
            </label>
          </div>
        </form>
      </Modal>
    </>
  );
}
