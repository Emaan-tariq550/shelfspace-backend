import { useState } from "react";
import { assignLibrarian, approveLibrarian } from "../services/adminService.js";
import { getErrorMessage } from "../services/api.js";
import Modal from "./Modal.jsx";
import Field from "./Field.jsx";
import Alert from "./Alert.jsx";

// Gives a librarian ONE library. libraries come from the backend.
// mode "approve": approves a pending application AND assigns the library in one step.
// mode "assign": moves an already approved librarian to a library.
function AssignLibraryModal({ librarian, libraries, mode = "assign", onClose, onSaved }) {
  const isApprove = mode === "approve";

  // Only active libraries can be chosen.
  const activeLibraries = libraries.filter((library) => library.status === "active");

  // Start with the current library, or the library the librarian applied for.
  const firstChoice = librarian.library_id || librarian.requested_library_id || "";
  const startId = activeLibraries.some((library) => library.library_id === firstChoice) ? firstChoice : "";

  const [libraryId, setLibraryId] = useState(startId);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const requestedLibrary = libraries.find(
    (library) => library.library_id === librarian.requested_library_id
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (libraryId === "") {
      setError("Please choose a library.");
      return;
    }

    setSaving(true);
    try {
      const response = isApprove
        ? await approveLibrarian(librarian.user_id, libraryId)
        : await assignLibrarian(librarian.user_id, libraryId);
      onSaved(response.data.message, isApprove);
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  const title = (isApprove ? "Approve " : "Assign ") + librarian.name;

  return (
    <Modal title={title} onClose={onClose}>
      {error && <Alert type="error">{error}</Alert>}

      {activeLibraries.length === 0 ? (
        <p className="muted">There is no active library. Please create or activate a library first.</p>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {isApprove && (
            <p className="hint">
              {requestedLibrary
                ? "Applied for: " + requestedLibrary.name + " (" + requestedLibrary.library_code + ")."
                : "This application did not choose a library."}
            </p>
          )}

          <Field label="Library">
            <select value={libraryId} onChange={(event) => setLibraryId(event.target.value)}>
              <option value="">Choose a library</option>
              {activeLibraries.map((library) => (
                <option key={library.library_id} value={library.library_id}>
                  {library.name} ({library.library_code})
                </option>
              ))}
            </select>
          </Field>
          <p className="hint">
            A librarian works in exactly one library.
            {isApprove
              ? " Approving gives this library to the librarian right away."
              : " Choosing another library moves them."}
          </p>

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : isApprove ? "Approve and assign" : "Assign library"}
            </button>
          </div>
        </form>
      )}

      {activeLibraries.length === 0 && (
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      )}
    </Modal>
  );
}

export default AssignLibraryModal;