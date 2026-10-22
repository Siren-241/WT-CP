import { cn } from '@utils/classNames';
import './FormInput.css';

/**
 * Controlled text input with label, helper text, and validation message.
 */
export default function FormInput({
  id, label, error, helper, required,
  className, containerClassName,
  ...inputProps
}) {
  return (
    <div className={cn('form-field', containerClassName)}>
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
          {required && <span className="form-label__required">*</span>}
        </label>
      )}
      <input
        id={id}
        className={cn('form-input', error && 'form-input--error', className)}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : helper ? `${id}-helper` : undefined}
        {...inputProps}
      />
      {error  && <p id={`${id}-error`}  className="form-error">{error}</p>}
      {helper && !error && <p id={`${id}-helper`} className="form-helper">{helper}</p>}
    </div>
  );
}
