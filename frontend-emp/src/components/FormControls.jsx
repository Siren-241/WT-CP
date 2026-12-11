import { useState } from 'react';
import { Eye, EyeSlash } from '@phosphor-icons/react';
import { cn } from '@utils/classNames';
import './primitives.css';

export function Input({
  id,
  label,
  type = 'text',
  required = false,
  helperText,
  error,
  leftIcon,
  className,
  ...props
}) {
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const effectiveType = isPassword && revealed ? 'text' : type;

  const describedBy = [
    helperText ? `${id}-helper` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cn('ui-field', className)}>
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          <span>{label}</span>
          {required && <span className="ui-field__required" aria-hidden="true">*</span>}
        </label>
      )}
      <div className="ui-input-wrap">
        {leftIcon && (
          <span className="ui-input__left-icon" aria-hidden="true">
            {leftIcon}
          </span>
        )}
        <input
          id={id}
          type={effectiveType}
          required={required}
          aria-required={required || undefined}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'ui-input',
            leftIcon && 'ui-input--with-icon',
            isPassword && 'ui-input--with-toggle'
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            className="ui-input__toggle"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
          >
            {revealed ? <EyeSlash size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {helperText && (
        <span id={`${id}-helper`} className="ui-field__helper">
          {helperText}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="ui-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function Select({
  id,
  label,
  required = false,
  helperText,
  error,
  options = [],
  placeholder,
  className,
  children,
  ...props
}) {
  const describedBy = [
    helperText ? `${id}-helper` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cn('ui-field', className)}>
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          <span>{label}</span>
          {required && <span className="ui-field__required" aria-hidden="true">*</span>}
        </label>
      )}
      <select
        id={id}
        required={required}
        aria-required={required || undefined}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy || undefined}
        className="ui-select"
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {children}
      </select>
      {helperText && (
        <span id={`${id}-helper`} className="ui-field__helper">
          {helperText}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="ui-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function Textarea({
  id,
  label,
  required = false,
  helperText,
  error,
  className,
  ...props
}) {
  const describedBy = [
    helperText ? `${id}-helper` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cn('ui-field', className)}>
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          <span>{label}</span>
          {required && <span className="ui-field__required" aria-hidden="true">*</span>}
        </label>
      )}
      <textarea
        id={id}
        required={required}
        aria-required={required || undefined}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy || undefined}
        className="ui-textarea"
        {...props}
      />
      {helperText && (
        <span id={`${id}-helper`} className="ui-field__helper">
          {helperText}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="ui-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
