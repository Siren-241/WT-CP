import { cn } from '@utils/classNames';
import './Badge.css';

const VARIANTS = {
  active:     'success',
  inactive:   'danger',
  pending:    'warning',
  on_leave:   'warning',
  terminated: 'danger',
  default:    'default',
};

/**
 * Badge — status pill component.
 * @param {string} variant - 'success' | 'danger' | 'warning' | 'info' | 'primary' | 'default'
 * @param {string} status  - shorthand: 'active' | 'inactive' | 'pending'
 */
export default function Badge({ children, variant, status, className }) {
  const resolvedVariant = variant ?? VARIANTS[status] ?? 'default';
  return (
    <span className={cn('badge', `badge--${resolvedVariant}`, className)}>
      {children}
    </span>
  );
}
