import { Info, Warning, CheckCircle, XCircle } from '@phosphor-icons/react';
import { cn } from '@utils/classNames';
import './primitives.css';

const ICONS = {
  info: Info,
  warning: Warning,
  success: CheckCircle,
  danger: XCircle,
};

export default function Banner({
  tone = 'info',
  title,
  children,
  action,
  role,
  className,
}) {
  const Icon = ICONS[tone] || Info;
  const computedRole = role || (tone === 'danger' || tone === 'warning' ? 'alert' : 'status');

  return (
    <div className={cn('ui-banner', `ui-banner--${tone}`, className)} role={computedRole}>
      <div className="ui-banner__main">
        <Icon size={18} className="ui-banner__icon" aria-hidden="true" />
        <div>
          {title && <div className="ui-banner__title">{title}</div>}
          {children && <div className="ui-banner__body">{children}</div>}
        </div>
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}
