import Modal from './Modal';
import './ConfirmDialog.css';

/**
 * ConfirmDialog — destructive action confirmation modal.
 */
export default function ConfirmDialog({
  isOpen, onClose, onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed? This action cannot be undone.',
  confirmLabel = 'Confirm',
  danger = false,
  isLoading = false,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm"
      footer={
        <>
          <button id="confirm-cancel-btn" className="btn btn--ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </button>
          <button
            id="confirm-action-btn"
            className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? 'Processing…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-dialog__message">{message}</p>
    </Modal>
  );
}
