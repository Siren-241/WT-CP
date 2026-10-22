import { cn } from '@utils/classNames';
import './Spinner.css';

/**
 * Spinner — loading indicator.
 * @param {string} size - 'sm' | 'md' | 'lg'
 * @param {string} className
 */
export default function Spinner({ size = 'md', className }) {
  return (
    <div className={cn('spinner-wrap', className)} role="status" aria-label="Loading">
      <div className={cn('spinner', `spinner--${size}`)} />
    </div>
  );
}
