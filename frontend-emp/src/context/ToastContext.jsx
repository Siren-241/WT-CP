import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle, Info, Warning, XCircle, X } from '@phosphor-icons/react';
import { cn } from '@utils/classNames';
import { ToastContext } from './toastState';
import '@components/primitives.css';

const ICONS = {
  success: CheckCircle,
  error: XCircle,
  warning: Warning,
  info: Info,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleTimer = useCallback(
    (id, duration = 4500) => {
      const existing = timersRef.current.get(id);
      if (existing) window.clearTimeout(existing);
      const handle = window.setTimeout(() => dismiss(id), duration);
      timersRef.current.set(id, handle);
    },
    [dismiss]
  );

  const push = useCallback(
    (tone, message, duration = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message, duration }]);
      scheduleTimer(id, duration);
    },
    [scheduleTimer]
  );

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      map.forEach((t) => window.clearTimeout(t));
      map.clear();
    };
  }, []);

  const notify = {
    success: (msg) => push('success', msg),
    error: (msg) => push('error', msg, 6000),
    warning: (msg) => push('warning', msg, 5500),
    info: (msg) => push('info', msg),
  };

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => {
          const Icon = ICONS[toast.tone] || Info;
          return (
            <div
              key={toast.id}
              className={cn('ui-toast', `ui-toast--${toast.tone}`)}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              onMouseEnter={() => {
                const timer = timersRef.current.get(toast.id);
                if (timer) window.clearTimeout(timer);
              }}
              onMouseLeave={() => scheduleTimer(toast.id, 2500)}
            >
              <div className="ui-toast__content">
                <Icon size={18} className="ui-toast__icon" aria-hidden="true" />
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(toast.id)}
                style={{
                  minWidth: '28px',
                  minHeight: '28px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-muted)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
