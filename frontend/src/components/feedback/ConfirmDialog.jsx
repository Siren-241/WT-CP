import Modal from './Modal';
import './ConfirmDialog.css';

/**
 * ConfirmDialog — destructive and sensitive action confirmation modal.
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed? This action cannot be undone.',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  variant = 'primary',
  isLoading = false,
  children,
}) {
  const isDanger = danger || variant === 'danger';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button
            id="confirm-cancel-btn"
            type="button"
            className="btn btn--secondary"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </button>
          <button
            id="confirm-action-btn"
            type="button"
            className={`btn ${isDanger ? 'btn--danger' : 'btn--primary'}`}
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? 'Processing…' : confirmLabel}
          </button>
        </>
      }
    >
      {message && <p className="confirm-dialog__message">{message}</p>}
      {children}
    </Modal>
  );
}
