import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { listCategories, getMyInterests, saveMyInterests } from "../services/profileService.js";
import { getErrorMessage } from "../services/api.js";
import Loader from "./Loader.jsx";
import Alert from "./Alert.jsx";

// Student / Member: choose book categories. The backend saves them in lower case.
function InterestsPanel() {
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listCategories(), getMyInterests()])
      .then(([categoryResponse, interestResponse]) => {
        if (cancelled) return;
        setCategories(categoryResponse.data.data);
        setSelected(interestResponse.data.data || []);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Every category is a chip. An old saved interest that is no longer a category stays visible,
  // so saving never removes it by accident.
  const options = categories.map((name) => ({ key: name.toLowerCase(), label: name }));
  const categoryKeys = options.map((option) => option.key);
  for (const item of selected) {
    if (!categoryKeys.includes(item)) options.push({ key: item, label: item });
  }

  function toggle(key) {
    setMessage("");
    if (selected.includes(key)) {
      setSelected(selected.filter((item) => item !== key));
    } else {
      setSelected([...selected, key]);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await saveMyInterests(selected);
      setSelected(response.data.data);
      setMessage(response.data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel">
      <h3>Book interests</h3>
      <p className="muted">Pick the categories you enjoy. They are used to suggest books to you.</p>

      {loading && <Loader text="Loading categories..." />}
      {error && <Alert type="error">{error}</Alert>}
      {message && <Alert type="success">{message}</Alert>}

      {!loading && options.length === 0 && !error && (
        <p className="muted">
          There are no book categories yet, because the libraries you can use have no books.
        </p>
      )}

      {!loading && options.length > 0 && (
        <>
          <div className="chip-list">
            {options.map((option) => {
              const on = selected.includes(option.key);
              return (
                <button
                  key={option.key}
                  type="button"
                  className={on ? "chip selected" : "chip"}
                  aria-pressed={on}
                  onClick={() => toggle(option.key)}
                >
                  {on && <Check size={14} />}
                  {option.label}
                </button>
              );
            })}
          </div>

          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save interests"}
          </button>
        </>
      )}
    </div>
  );
}

export default InterestsPanel;