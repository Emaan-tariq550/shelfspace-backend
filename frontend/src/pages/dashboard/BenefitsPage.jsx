import { useEffect, useState } from "react";
import { getStudentBenefits, saveStudentBenefits } from "../../services/adminService.js";
import { getErrorMessage } from "../../services/api.js";
import Field from "../../components/Field.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// SuperAdmin: platform-wide benefits for Students.
// Values come from the backend. Before the first save the backend sends data = null,
// so the form starts empty (switches off, extra renewals blank).
function BenefitsPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [hasSaved, setHasSaved] = useState(false);

  const [isActive, setIsActive] = useState(false);
  const [freeRenewal, setFreeRenewal] = useState(false);
  const [extraRenewals, setExtraRenewals] = useState("");
  const [reservationBenefit, setReservationBenefit] = useState(false);
  const [requireNoUnpaidFines, setRequireNoUnpaidFines] = useState(false);

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  // Puts the backend values into the form.
  function fillForm(data) {
    setIsActive(data.is_active);
    setFreeRenewal(data.free_renewal);
    setExtraRenewals(String(data.extra_renewals));
    setReservationBenefit(data.reservation_benefit);
    setRequireNoUnpaidFines(data.require_no_unpaid_fines);
  }

  useEffect(() => {
    let cancelled = false;
    getStudentBenefits()
      .then((response) => {
        if (cancelled) return;
        const data = response.data.data;
        if (data) {
          fillForm(data);
          setHasSaved(true);
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");
    setSuccess("");

    const found = {};
    // Whole number, 0 or more (same rule as the backend).
    if (!/^\d+$/.test(extraRenewals.trim())) {
      found.extraRenewals = "Enter a whole number, 0 or more";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const response = await saveStudentBenefits({
        is_active: isActive,
        free_renewal: freeRenewal,
        extra_renewals: Number(extraRenewals),
        reservation_benefit: reservationBenefit,
        require_no_unpaid_fines: requireNoUnpaidFines,
      });
      fillForm(response.data.data);
      setHasSaved(true);
      setSuccess(response.data.message);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loader text="Loading student benefits..." />;

  return (
    <div>
      <h1 className="welcome">Student Benefits</h1>
      <p className="welcome-sub">
        Extra privileges for Students on the whole platform. Members are not affected.
      </p>

      {loadError && <Alert type="error">{loadError}</Alert>}
      {success && <Alert type="success">{success}</Alert>}
      {serverError && <Alert type="error">{serverError}</Alert>}

      {!loadError && !hasSaved && (
        <Alert type="info">No student benefits have been saved yet. Set them up below.</Alert>
      )}

      {!loadError && (
        <div className="panel form-panel">
          <form onSubmit={handleSubmit} noValidate>
            <label className="check-row">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
              />
              <span>
                <strong>Benefits are active</strong>
                <span className="muted small">When off, no Student gets any benefit.</span>
              </span>
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={freeRenewal}
                onChange={(event) => setFreeRenewal(event.target.checked)}
              />
              <span>
                <strong>Free renewal</strong>
                <span className="muted small">Students can use the renewal benefit.</span>
              </span>
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={reservationBenefit}
                onChange={(event) => setReservationBenefit(event.target.checked)}
              />
              <span>
                <strong>Reservation benefit</strong>
                <span className="muted small">Students can use the reservation benefit.</span>
              </span>
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={requireNoUnpaidFines}
                onChange={(event) => setRequireNoUnpaidFines(event.target.checked)}
              />
              <span>
                <strong>Require no unpaid fines</strong>
                <span className="muted small">A Student with an outstanding fine gets no benefits.</span>
              </span>
            </label>

            <Field label="Extra renewals" error={errors.extraRenewals}>
              <input
                inputMode="numeric"
                placeholder="Example: 1"
                value={extraRenewals}
                onChange={(event) => setExtraRenewals(event.target.value)}
              />
            </Field>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save benefits"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default BenefitsPage;