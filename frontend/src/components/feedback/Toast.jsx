import { useState } from 'react';
import { useNotification } from '@context/NotificationContext';
import { cn } from '@utils/classNames';
import './Toast.css';

const ICONS = {
  success: '✓',
  error:   '✕',
  warning: '⚠',
  info:    'ℹ',
};

function ToastItem({ toast, onDismiss }) {
  const [exiting, setExiting] = useState(false);

  function dismiss() {
    setExiting(true);
    setTimeout(() => onDismiss(toast.id), 300);
  }

  return (
    <div className={cn('toast', `toast--${toast.type}`, exiting && 'toast--exit')}>
      <span className="toast__icon">{ICONS[toast.type]}</span>
      <p className="toast__message">{toast.message}</p>
      <button className="toast__close" onClick={dismiss} aria-label="Dismiss">×</button>
    </div>
  );
}

export default function ToastContainer() {
  const { toasts, removeToast } = useNotification();

  return (
    <div className="toast-container" role="region" aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={removeToast} />
      ))}
    </div>
  );
}
