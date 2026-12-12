import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { addCopies } from "../services/bookService.js";
import { getErrorMessage } from "../services/api.js";
import Modal from "./Modal.jsx";
import Alert from "./Alert.jsx";

let nextRowId = 1;

function makeRow() {
  nextRowId = nextRowId + 1;
  return { id: nextRowId, barcode: "", shelf_location: "" };
}

function AddCopiesModal({ book, onClose, onSaved }) {
  const [rows, setRows] = useState([makeRow()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function changeRow(rowId, field, value) {
    setRows(rows.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)));
  }

  function removeRow(rowId) {
    setRows(rows.filter((row) => row.id !== rowId));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (rows.length === 0) {
      setError("Please add at least one copy.");
      return;
    }

    const seen = [];
    for (const row of rows) {
      const barcode = row.barcode.trim();
      if (barcode === "" || row.shelf_location.trim() === "") {
        setError("Every copy needs a barcode and a shelf location.");
        return;
      }
      if (seen.includes(barcode)) {
        setError("Barcode " + barcode + " is repeated in your list.");
        return;
      }
      seen.push(barcode);
    }

    setSaving(true);
    try {
      const copies = rows.map((row) => ({
        barcode: row.barcode.trim(),
        shelf_location: row.shelf_location.trim(),
      }));
      const response = await addCopies(book.book_id, copies);
      onSaved(response.data.message);
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={"Add copies - " + book.title} onClose={onClose}>
      {error && <Alert type="error">{error}</Alert>}

      <form onSubmit={handleSubmit} noValidate>
        {rows.map((row, index) => (
          <div className="copy-row" key={row.id}>
            <label className="field">
              <span className="field-label">{index === 0 ? "Barcode" : ""}</span>
              <input
                placeholder="Barcode"
                value={row.barcode}
                onChange={(event) => changeRow(row.id, "barcode", event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">{index === 0 ? "Shelf location" : ""}</span>
              <input
                placeholder="Shelf location"
                value={row.shelf_location}
                onChange={(event) => changeRow(row.id, "shelf_location", event.target.value)}
              />
            </label>
            <button
              type="button"
              className="icon-btn"
              onClick={() => removeRow(row.id)}
              aria-label="Remove this copy"
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}

        <button type="button" className="btn btn-outline" onClick={() => setRows([...rows, makeRow()])}>
          <Plus size={18} />
          Add another copy
        </button>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save copies"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default AddCopiesModal;