import Modal from "./Modal.jsx";

// Asks "are you sure?" before an important action.
function ConfirmDialog({ title, message, confirmText = "Confirm", busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="muted">{message}</p>
      <div className="modal-actions">
        <button className="btn btn-outline" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={onConfirm} disabled={busy}>
          {busy ? "Please wait..." : confirmText}
        </button>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;