import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth, getHomePath } from "../../context/AuthContext.jsx";
import { listLibraries } from "../../services/adminService.js";
import { getRecommendations } from "../../services/recommendationService.js";
import { getErrorMessage } from "../../services/api.js";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

const LIMIT_OPTIONS = [5, 10, 20];

// Student and Member: books chosen for the reader by the backend.
// The backend only recommends books that are available now and that the reader has not borrowed before.
function RecommendationsPage() {
  const { user } = useAuth();
  const base = getHomePath(user.role);

  const [limit, setLimit] = useState(10);
  // result = { limit, items, libraries }, so an old answer is not shown for a new limit
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null); // { text, isNotReady }

  useEffect(() => {
    let cancelled = false;

    async function loadRecommendations() {
      try {
        const response = await getRecommendations(limit);

        // Library names are only a help. If this call fails we show the library id instead.
        let libraries = [];
        try {
          const libraryResponse = await listLibraries();
          libraries = libraryResponse.data.data;
        } catch {
          libraries = [];
        }

        if (!cancelled) {
          setError(null);
          setResult({ limit, items: response.data.data, libraries });
        }
      } catch (err) {
        if (!cancelled) {
          setResult(null);
          // 400 = the SuperAdmin has not saved the recommendation settings yet.
          const isNotReady = Boolean(err.response && err.response.status === 400);
          setError({ text: getErrorMessage(err), isNotReady });
        }
      }
    }

    loadRecommendations();
    return () => {
      cancelled = true;
    };
  }, [limit]);

  const current = result && result.limit === limit ? result : null;

  function libraryName(id) {
    if (!current) return id;
    const found = current.libraries.find((library) => library.library_id === id);
    return found ? found.name : id;
  }

  return (
    <div>
      <h1 className="welcome">Recommended for you</h1>
      <p className="welcome-sub">
        Books available right now, ranked by your interests, your past loans and what other readers
        borrow.
      </p>

      <div className="toolbar">
        <select
          aria-label="Number of books"
          value={limit}
          onChange={(event) => setLimit(Number(event.target.value))}
        >
          {LIMIT_OPTIONS.map((count) => (
            <option key={count} value={count}>
              Show {count} books
            </option>
          ))}
        </select>
      </div>

      {error && <Alert type={error.isNotReady ? "info" : "error"}>{error.text}</Alert>}
      {!error && current === null && <Loader text="Finding books for you..." />}

      {!error && current !== null && current.items.length === 0 && (
        <div className="empty-box big">
          <h3>No recommendation yet</h3>
          <p>
            Choose your book interests in your profile and borrow a few books. Books you already
            borrowed are not recommended again.
          </p>
          <Link to={base + "/profile"} className="btn btn-primary">
            Open profile
          </Link>
        </div>
      )}

      {!error && current !== null && current.items.length > 0 && (
        <div className="rec-grid">
          {current.items.map((item, index) => {
            const book = item.book;
            return (
              <article className="panel rec-card" key={book.book_id}>
                <div className="rec-top">
                  <span className="muted small">No. {index + 1}</span>
                  <span className="rec-score">Match score {item.score.toFixed(2)}</span>
                </div>

                <h3>{book.title}</h3>
                <p className="muted">
                  {book.author} - {book.category}
                </p>
                <p className="muted small">{libraryName(book.library_id)}</p>

                <ul className="rec-reasons">
                  {item.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>

                <p className="muted small">
                  {book.available_copies} of {book.total_copies} copies available
                </p>

                <Link to={base + "/books/" + book.book_id} className="btn btn-outline btn-small">
                  View book
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default RecommendationsPage;