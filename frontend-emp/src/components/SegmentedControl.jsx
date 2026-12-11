import { cn } from '@utils/classNames';
import './primitives.css';

export default function SegmentedControl({
  options = [],
  value,
  onChange,
  ariaLabel,
  disabled = false,
  className,
}) {
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const count = Math.max(1, options.length);

  function handleKeyDown(event, index) {
    if (disabled) return;
    let nextIndex = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % options.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = options.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      onChange?.(options[nextIndex].value);
      const buttons = event.currentTarget.parentElement?.querySelectorAll('[role="radio"]');
      buttons?.[nextIndex]?.focus();
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn('ui-segmented', className)}
    >
      <span
        className="ui-segmented__thumb"
        aria-hidden="true"
        style={{
          width: `calc((100% - 8px - ${(count - 1) * 2}px) / ${count})`,
          transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 2}px))`,
        }}
      />
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange?.(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className="ui-segmented__option"
          >
            {opt.icon && <span aria-hidden="true" style={{ display: 'inline-flex' }}>{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
