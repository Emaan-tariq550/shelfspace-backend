import { useEffect, useState } from "react";
import {
  getRecommendationSettings,
  saveRecommendationSettings,
} from "../../services/recommendationService.js";
import { getErrorMessage } from "../../services/api.js";
import Field from "../../components/Field.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// SuperAdmin: the four weights that decide how books are ranked for readers.
// Before the first save the backend sends data = null, so the form starts empty.
function RecommendationSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [hasSaved, setHasSaved] = useState(false);

  const [categoryWeight, setCategoryWeight] = useState("");
  const [historyWeight, setHistoryWeight] = useState("");
  const [popularityWeight, setPopularityWeight] = useState("");
  const [availabilityWeight, setAvailabilityWeight] = useState("");

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  // Puts the backend values into the form.
  function fillForm(data) {
    setCategoryWeight(String(data.category_weight));
    setHistoryWeight(String(data.history_weight));
    setPopularityWeight(String(data.popularity_weight));
    setAvailabilityWeight(String(data.availability_weight));
  }

  useEffect(() => {
    let cancelled = false;
    getRecommendationSettings()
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

  // A weight is a number that is 0 or more, for example 2 or 1.5
  function checkWeight(text) {
    return /^\d+(\.\d+)?$/.test(text.trim());
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");
    setSuccess("");

    const found = {};
    const message = "Enter a number, 0 or more (example: 2 or 1.5)";
    if (!checkWeight(categoryWeight)) found.category = message;
    if (!checkWeight(historyWeight)) found.history = message;
    if (!checkWeight(popularityWeight)) found.popularity = message;
    if (!checkWeight(availabilityWeight)) found.availability = message;
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const response = await saveRecommendationSettings({
        category_weight: Number(categoryWeight),
        history_weight: Number(historyWeight),
        popularity_weight: Number(popularityWeight),
        availability_weight: Number(availabilityWeight),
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

  if (loading) return <Loader text="Loading recommendation settings..." />;

  return (
    <div>
      <h1 className="welcome">Recommendation Settings</h1>
      <p className="welcome-sub">
        Choose how much each reason counts when books are recommended to Students and Members. A
        bigger number means a bigger influence.
      </p>

      {loadError && <Alert type="error">{loadError}</Alert>}
      {success && <Alert type="success">{success}</Alert>}
      {serverError && <Alert type="error">{serverError}</Alert>}

      {!loadError && !hasSaved && (
        <Alert type="info">
          No settings have been saved yet. Until you save them, readers cannot see recommendations.
        </Alert>
      )}

      {!loadError && (
        <div className="panel form-panel">
          <form onSubmit={handleSubmit} noValidate>
            <Field label="Matches the reader's interest" error={errors.category}>
              <input
                inputMode="decimal"
                placeholder="Example: 3"
                value={categoryWeight}
                onChange={(event) => setCategoryWeight(event.target.value)}
              />
            </Field>
            <p className="hint">Added when the book's category is one of the reader's chosen interests.</p>

            <Field label="Matches the reader's loan history" error={errors.history}>
              <input
                inputMode="decimal"
                placeholder="Example: 2"
                value={historyWeight}
                onChange={(event) => setHistoryWeight(event.target.value)}
              />
            </Field>
            <p className="hint">
              Grows with the share of the reader's past loans that were in the same category.
            </p>

            <Field label="Popularity" error={errors.popularity}>
              <input
                inputMode="decimal"
                placeholder="Example: 1"
                value={popularityWeight}
                onChange={(event) => setPopularityWeight(event.target.value)}
              />
            </Field>
            <p className="hint">Grows with how often other readers borrowed the book.</p>

            <Field label="Availability" error={errors.availability}>
              <input
                inputMode="decimal"
                placeholder="Example: 1"
                value={availabilityWeight}
                onChange={(event) => setAvailabilityWeight(event.target.value)}
              />
            </Field>
            <p className="hint">Grows with the share of the book's copies that are free now.</p>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save settings"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default RecommendationSettingsPage;