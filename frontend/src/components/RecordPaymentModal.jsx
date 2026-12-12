import { useEffect, useState } from "react";
import { listFines, recordPayment } from "../services/fineService.js";
import { getErrorMessage } from "../services/api.js";
import { formatMoney } from "../utils/format.js";
import Modal from "./Modal.jsx";
import Field from "./Field.jsx";
import Alert from "./Alert.jsx";
import Loader from "./Loader.jsx";

// Librarian only.
// If a fine is given, the payment is for that fine.
// If not, the librarian chooses one from the unpaid / partial fines of the library.
function RecordPaymentModal({ fine, onClose, onSaved }) {
  const [fines, setFines] = useState([]);
  const [loadingFines, setLoadingFines] = useState(!fine);
  const [fineId, setFineId] = useState("");
  const [amount, setAmount] = useState(fine ? String(fine.outstanding_amount) : "");
  const [method, setMethod] = useState("");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  // Load the fines only when no fine was given.
  useEffect(() => {
    if (fine) return;
    let cancelled = false;
    listFines()
      .then((response) => {
        // Only fines that still have something to pay.
        const payable = response.data.data.filter((item) => item.outstanding_amount > 0);
        if (!cancelled) setFines(payable);
      })
      .catch((err) => {
        if (!cancelled) setServerError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingFines(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fine]);

  const selected = fine || fines.find((item) => item.fine_id === fineId);

  function handleFineChange(event) {
    const newId = event.target.value;
    setFineId(newId);
    const chosen = fines.find((item) => item.fine_id === newId);
    // Fill the full outstanding amount, the librarian can change it.
    setAmount(chosen ? String(chosen.outstanding_amount) : "");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const found = {};
    if (!selected) found.fineId = "Please choose a fine";

    const cleanAmount = amount.trim();
    // Digits with at most 2 decimals, for example 50 or 50.5 or 50.25
    if (!/^\d+(\.\d{1,2})?$/.test(cleanAmount) || Number(cleanAmount) <= 0) {
      found.amount = "Enter an amount greater than zero (at most 2 decimals)";
    } else if (selected && Number(cleanAmount) > selected.outstanding_amount) {
      found.amount =
        "This is more than the outstanding " + formatMoney(selected.outstanding_amount);
    }

    if (method.trim() === "") found.method = "Payment method is required";

    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const response = await recordPayment(selected.fine_id, Number(cleanAmount), method.trim());
      onSaved(response.data.data);
    } catch (err) {
      setServerError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title="Record a payment" onClose={onClose}>
      {loadingFines && <Loader text="Loading fines..." />}
      {serverError && <Alert type="error">{serverError}</Alert>}

      {!loadingFines && !fine && fines.length === 0 && !serverError && (
        <p className="muted">There are no unpaid fines in your library right now.</p>
      )}

      {!loadingFines && (fine || fines.length > 0) && (
        <form onSubmit={handleSubmit} noValidate>
          {fine ? (
            <ul className="detail-list wide">
              <li>
                <span>Fine</span>
                <strong>{fine.fine_id}</strong>
              </li>
              <li>
                <span>Reader</span>
                <strong>{fine.user_id}</strong>
              </li>
              <li>
                <span>Outstanding</span>
                <strong>{formatMoney(fine.outstanding_amount)}</strong>
              </li>
            </ul>
          ) : (
            <Field label="Fine" error={errors.fineId}>
              <select value={fineId} onChange={handleFineChange}>
                <option value="">Choose a fine</option>
                {fines.map((item) => (
                  <option key={item.fine_id} value={item.fine_id}>
                    {item.fine_id} - reader {item.user_id} - outstanding{" "}
                    {formatMoney(item.outstanding_amount)}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field label="Amount received" error={errors.amount}>
            <input
              inputMode="decimal"
              placeholder="Example: 50"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </Field>

          <Field label="Payment method" error={errors.method}>
            <input
              list="payment-method-suggestions"
              placeholder="Example: Cash"
              value={method}
              onChange={(event) => setMethod(event.target.value)}
            />
          </Field>
          <datalist id="payment-method-suggestions">
            <option value="Cash" />
            <option value="Bank transfer" />
            <option value="Cheque" />
          </datalist>

          <p className="hint">
            This only records a payment that was already received. ShelfSpace does not take online
            payments.
          </p>

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Record payment"}
            </button>
          </div>
        </form>
      )}

      {!loadingFines && !fine && fines.length === 0 && (
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      )}
    </Modal>
  );
}

export default RecordPaymentModal;