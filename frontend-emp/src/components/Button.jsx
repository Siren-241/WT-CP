import { CircleNotch } from '@phosphor-icons/react';
import { cn } from '@utils/classNames';
import './primitives.css';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  className,
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        'ui-btn',
        `ui-btn--${variant}`,
        size !== 'md' && `ui-btn--${size}`,
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <CircleNotch size={16} className="ui-btn__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
