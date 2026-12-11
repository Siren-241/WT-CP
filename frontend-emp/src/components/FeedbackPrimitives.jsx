import { cn } from '@utils/classNames';
import './primitives.css';

export function Skeleton({ width = '100%', height = '16px', className, style }) {
  return (
    <span
      className={cn('ui-skeleton', className)}
      aria-hidden="true"
      style={{ width, height, ...style }}
    />
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="ui-empty">
      {icon && <div className="ui-empty__icon" aria-hidden="true">{icon}</div>}
      <p className="ui-empty__title">{title}</p>
      {description && <p className="ui-empty__desc">{description}</p>}
      {action && <div style={{ marginTop: 'var(--space-2)' }}>{action}</div>}
    </div>
  );
}

export function Tooltip({ label, children }) {
  return (
    <span className="ui-tooltip-wrap">
      {children}
      <span className="ui-tooltip" role="tooltip">
        {label}
      </span>
    </span>
  );
}
