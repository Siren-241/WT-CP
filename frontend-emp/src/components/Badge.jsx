import { cn } from '@utils/classNames';
import './primitives.css';

export default function Badge({ children, tone = 'neutral', icon, className }) {
  return (
    <span className={cn('ui-badge', `ui-badge--${tone}`, className)}>
      {icon && <span aria-hidden="true" style={{ display: 'inline-flex' }}>{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
