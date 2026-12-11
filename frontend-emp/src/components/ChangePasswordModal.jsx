import { useState } from 'react';
import authService from '@api/authService';
import { parseApiError } from '@utils/errorHandler';
import { useToast } from '@context/toastState';
import Modal from './Modal';
import Button from './Button';
import Banner from './Banner';
import { Input } from './FormControls';

export default function ChangePasswordModal({ isOpen, onClose }) {
  const { notify } = useToast();
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function resetAndClose() {
    if (submitting) return;
    setForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    setErrors({});
    setSubmitError('');
    onClose?.();
  }

  function validate() {
    const next = {};
    if (!form.currentPassword) next.currentPassword = 'Enter your current password.';
    if (!form.newPassword) {
      next.newPassword = 'Enter a new password.';
    } else if (form.newPassword.length < 6) {
      next.newPassword = 'New password must be at least 6 characters.';
    }
    if (!form.confirmNewPassword) {
      next.confirmNewPassword = 'Confirm your new password.';
    } else if (form.confirmNewPassword !== form.newPassword) {
      next.confirmNewPassword = 'Passwords do not match.';
    }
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
      await authService.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      notify.success('Password updated successfully.');
      resetAndClose();
    } catch (error) {
      setSubmitError(parseApiError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      title="Change Password"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={resetAndClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="emp-change-password-form" loading={submitting}>
            Update Password
          </Button>
        </>
      }
    >
      <form
        id="emp-change-password-form"
        onSubmit={handleSubmit}
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
      >
        {submitError && <Banner tone="danger">{submitError}</Banner>}

        <Input
          id="cp-current"
          label="Current Password"
          type="password"
          autoComplete="current-password"
          required
          value={form.currentPassword}
          error={errors.currentPassword}
          onChange={(e) => {
            setForm((p) => ({ ...p, currentPassword: e.target.value }));
            if (errors.currentPassword) setErrors((p) => ({ ...p, currentPassword: '' }));
          }}
        />

        <Input
          id="cp-new"
          label="New Password"
          type="password"
          autoComplete="new-password"
          helperText="Minimum 6 characters."
          required
          value={form.newPassword}
          error={errors.newPassword}
          onChange={(e) => {
            setForm((p) => ({ ...p, newPassword: e.target.value }));
            if (errors.newPassword) setErrors((p) => ({ ...p, newPassword: '' }));
          }}
        />

        <Input
          id="cp-confirm"
          label="Confirm New Password"
          type="password"
          autoComplete="new-password"
          required
          value={form.confirmNewPassword}
          error={errors.confirmNewPassword}
          onChange={(e) => {
            setForm((p) => ({ ...p, confirmNewPassword: e.target.value }));
            if (errors.confirmNewPassword) setErrors((p) => ({ ...p, confirmNewPassword: '' }));
          }}
        />
      </form>
    </Modal>
  );
}
