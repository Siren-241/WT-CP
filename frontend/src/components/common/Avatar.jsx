import { cn } from '@utils/classNames';
import './Avatar.css';

/** Generates initials from a full name string */
function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

const SIZE_MAP = { sm: 32, md: 40, lg: 56 };

/** Color variants cycling based on name */
const COLORS = ['primary', 'secondary', 'warning', 'success', 'info'];
function getColor(name = '') {
  const code = name.charCodeAt(0) || 0;
  return COLORS[code % COLORS.length];
}

export default function Avatar({ name, src, size = 'md', className }) {
  const px = SIZE_MAP[size] ?? 40;
  const color = getColor(name);

  return (
    <div
      className={cn('avatar', `avatar--${size}`, `avatar--${color}`, className)}
      style={{ width: px, height: px }}
      aria-label={name}
      role="img"
    >
      {src
        ? <img src={src} alt={name} className="avatar__img" />
        : <span className="avatar__initials">{getInitials(name)}</span>
      }
    </div>
  );
}
