import Spinner from '@components/feedback/Spinner';
import './FormActions.css';

/**
 * FormActions — Submit / Cancel button group.
 * @param {Function} onCancel     - Cancel handler
 * @param {string}   submitLabel  - Text for the submit button
 * @param {boolean}  isLoading    - Disables and shows spinner
 * @param {boolean}  danger       - Use danger button style for submit
 */
export default function FormActions({
  onCancel,
  submitLabel = 'Save Changes',
  cancelLabel = 'Cancel',
  isLoading = false,
  danger = false,
}) {
  return (
    <div className="form-actions">
      {onCancel && (
        <button
          type="button"
          id="form-cancel-btn"
          className="btn btn--ghost"
          onClick={onCancel}
          disabled={isLoading}
        >
          {cancelLabel}
        </button>
      )}
      <button
        type="submit"
        id="form-submit-btn"
        className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
        disabled={isLoading}
      >
        {isLoading && <Spinner size="sm" />}
        {submitLabel}
      </button>
    </div>
  );
}
