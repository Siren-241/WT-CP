import { cn } from '@utils/classNames';
import './FormInput.css';

export default function FormSelect({ id, label, error, required, options = [], className, containerClassName, placeholder, ...props }) {
  return (
    <div className={cn('form-field', containerClassName)}>
      {label && (
        <label htmlFor={id} className="form-label">
          {label}{required && <span className="form-label__required">*</span>}
        </label>
      )}
      <select
        id={id}
        className={cn('form-select', error && 'form-select--error', className)}
        aria-invalid={!!error}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
