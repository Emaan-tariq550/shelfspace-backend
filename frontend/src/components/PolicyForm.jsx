import { useState } from "react";
import { saveLibraryPolicy } from "../services/policyService.js";
import { getErrorMessage } from "../services/api.js";
import Field from "./Field.jsx";
import Alert from "./Alert.jsx";

// Whole number check, same idea as the backend (check_whole_number).
function isWholeNumber(text, minimum) {
  const clean = text.trim();
  return /^\d+$/.test(clean) && Number(clean) >= minimum;
}

// SuperAdmin only. policy = the saved policy, or null if the library has none yet.
function PolicyForm({ libraryId, policy, onSaved }) {
  const [maxBooks, setMaxBooks] = useState(policy ? String(policy.max_books) : "");
  const [borrowingDays, setBorrowingDays] = useState(policy ? String(policy.borrowing_days) : "");
  const [finePerDay, setFinePerDay] = useState(policy ? String(policy.fine_per_day) : "");
  const [maxRenewals, setMaxRenewals] = useState(policy ? String(policy.max_renewals) : "");
  const [renewalDays, setRenewalDays] = useState(policy ? String(policy.renewal_days) : "");
  const [reservationAllowed, setReservationAllowed] = useState(
    policy ? policy.reservation_allowed : false
  );
  const [renewalAllowed, setRenewalAllowed] = useState(policy ? policy.renewal_allowed : false);
  const [blockIfUnpaid, setBlockIfUnpaid] = useState(policy ? policy.block_if_unpaid_fines : false);

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const found = {};
    if (!isWholeNumber(maxBooks, 1)) found.maxBooks = "Enter a whole number, 1 or more";
    if (!isWholeNumber(borrowingDays, 1)) found.borrowingDays = "Enter a whole number, 1 or more";
    if (!/^\d+(\.\d{1,2})?$/.test(finePerDay.trim())) {
      found.finePerDay = "Enter 0 or more, with at most 2 decimals";
    }
    if (!isWholeNumber(maxRenewals, 0)) found.maxRenewals = "Enter a whole number, 0 or more";
    if (!isWholeNumber(renewalDays, 1)) found.renewalDays = "Enter a whole number, 1 or more";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const response = await saveLibraryPolicy(libraryId, {
        max_books: Number(maxBooks),
        borrowing_days: Number(borrowingDays),
        fine_per_day: Number(finePerDay),
        reservation_allowed: reservationAllowed,
        renewal_allowed: renewalAllowed,
        max_renewals: Number(maxRenewals),
        renewal_days: Number(renewalDays),
        block_if_unpaid_fines: blockIfUnpaid,
      });
      onSaved(response.data.message, response.data.data);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {serverError && <Alert type="error">{serverError}</Alert>}

      <Field label="Maximum books per reader" error={errors.maxBooks}>
        <input inputMode="numeric" value={maxBooks} onChange={(event) => setMaxBooks(event.target.value)} />
      </Field>

      <Field label="Borrowing period (days)" error={errors.borrowingDays}>
        <input
          inputMode="numeric"
          value={borrowingDays}
          onChange={(event) => setBorrowingDays(event.target.value)}
        />
      </Field>

      <Field label="Fine per late day" error={errors.finePerDay}>
        <input
          inputMode="decimal"
          value={finePerDay}
          onChange={(event) => setFinePerDay(event.target.value)}
        />
      </Field>

      <label className="check-row">
        <input
          type="checkbox"
          checked={reservationAllowed}
          onChange={(event) => setReservationAllowed(event.target.checked)}
        />
        <span>
          <strong>Reservations allowed</strong>
          <span className="muted small">Readers can join the waiting queue of a book.</span>
        </span>
      </label>

      <label className="check-row">
        <input
          type="checkbox"
          checked={renewalAllowed}
          onChange={(event) => setRenewalAllowed(event.target.checked)}
        />
        <span>
          <strong>Renewals allowed</strong>
          <span className="muted small">Readers can extend a loan.</span>
        </span>
      </label>

      <Field label="Maximum renewals per loan" error={errors.maxRenewals}>
        <input
          inputMode="numeric"
          value={maxRenewals}
          onChange={(event) => setMaxRenewals(event.target.value)}
        />
      </Field>

      <Field label="Days added by one renewal" error={errors.renewalDays}>
        <input
          inputMode="numeric"
          value={renewalDays}
          onChange={(event) => setRenewalDays(event.target.value)}
        />
      </Field>

      <label className="check-row">
        <input
          type="checkbox"
          checked={blockIfUnpaid}
          onChange={(event) => setBlockIfUnpaid(event.target.checked)}
        />
        <span>
          <strong>Block readers who have unpaid fines</strong>
          <span className="muted small">Applies this library rule when a reader has an outstanding fine.</span>
        </span>
      </label>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Saving..." : policy ? "Save policy" : "Create policy"}
      </button>
    </form>
  );
}

export default PolicyForm;