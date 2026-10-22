import { cn } from '@utils/classNames';
import './StatCard.css';

/**
 * StatCard — KPI metric display card.
 * @param {string} title   - Metric label
 * @param {string|number} value - The main metric value
 * @param {string} icon    - Emoji or SVG icon
 * @param {string} trend   - e.g. "+12% this month"
 * @param {string} variant - 'primary' | 'success' | 'warning' | 'danger'
 */
export default function StatCard({
  title,
  value,
  icon,
  trend,
  trendUp,
  variant = 'primary',
  badge,
  subtitle,
  onClick,
}) {
  return (
    <div
      className={cn('stat-card', `stat-card--${variant}`, onClick && 'stat-card--clickable')}
      onClick={onClick}
    >
      <div className="stat-card__icon-wrap">
        <span className="stat-card__icon">{icon}</span>
      </div>
      <div className="stat-card__body">
        <div className="stat-card__top">
          <p className="stat-card__title">{title}</p>
          {badge && <div className="stat-card__badge-box">{badge}</div>}
        </div>
        <div className="stat-card__val-row">
          <p className="stat-card__value">{value ?? '—'}</p>
        </div>
        {(trend || subtitle) && (
          <div className="stat-card__footer-row">
            {trend && (
              <p className={cn('stat-card__trend', trendUp ? 'stat-card__trend--up' : 'stat-card__trend--down')}>
                {trendUp ? '↑' : '↓'} {trend}
              </p>
            )}
            {subtitle && <p className="stat-card__subtitle">{subtitle}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
