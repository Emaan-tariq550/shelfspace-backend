import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listReservations, cancelReservation } from "../../services/loanService.js";
import { searchBooks } from "../../services/bookService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDate } from "../../utils/format.js";
import DataTable from "../../components/DataTable.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "fulfilled", label: "Fulfilled" },
  { key: "cancelled", label: "Cancelled" },
];

// Student / Member = "My Reservations"
// Librarian        = "Manage Reservations"
function ReservationsPage() {
  const { user } = useAuth();
  const isLibrarian = user.role === "Librarian";

  const [reservations, setReservations] = useState([]);
  const [bookTitles, setBookTitles] = useState({});
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = isLibrarian ? { include_archived: true } : {};
    searchBooks(params)
      .then((response) => {
        const titles = {};
        for (const book of response.data.data) {
          titles[book.book_id] = book.title;
        }
        setBookTitles(titles);
      })
      .catch(() => setBookTitles({}));
  }, [isLibrarian]);

  useEffect(() => {
    let cancelled = false;

    async function loadReservations() {
      setLoading(true);
      setError("");
      try {
        const params = {};
        if (filter !== "all") params.status = filter;
        const response = await listReservations(params);
        if (!cancelled) setReservations(response.data.data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadReservations();
    return () => {
      cancelled = true;
    };
  }, [filter, reloadKey]);

  async function handleCancel() {
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      const response = await cancelReservation(cancelTarget.reservation_id);
      setMessage(response.data.message);
      setCancelTarget(null);
      setReloadKey(reloadKey + 1);
    } catch (err) {
      setCancelTarget(null);
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { key: "reservation_id", label: "Reservation" },
    {
      key: "book_id",
      label: "Book",
      render: (item) => bookTitles[item.book_id] || item.book_id,
    },
  ];

  if (isLibrarian) {
    columns.push({ key: "user_id", label: "Reader" });
  }

  columns.push(
    { key: "reservation_date", label: "Reserved on", render: (item) => formatDate(item.reservation_date) },
    {
      key: "queue_position",
      label: "Queue position",
      render: (item) => (item.queue_position ? "#" + item.queue_position : "-"),
    },
    { key: "status", label: "Status", render: (item) => <StatusBadge status={item.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (item) =>
        item.status === "active" ? (
          <button className="btn btn-outline btn-small" onClick={() => setCancelTarget(item)}>
            Cancel
          </button>
        ) : (
          <span className="muted small">-</span>
        ),
    }
  );

  return (
    <div>
      <h1 className="welcome">{isLibrarian ? "Manage Reservations" : "My Reservations"}</h1>
      <p className="welcome-sub">
        {isLibrarian
          ? "All reservations of your library. Readers are served in the order they reserved."
          : "Books you are waiting for, and your place in the queue."}
      </p>

      {message && <Alert type="success">{message}</Alert>}
      {actionError && <Alert type="error">{actionError}</Alert>}

      <div className="tab-row">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            className={filter === item.key ? "tab active" : "tab"}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && <Loader text="Loading reservations..." />}
      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && !error && (
        <div className="panel">
          <DataTable
            columns={columns}
            rows={reservations}
            emptyText={
              filter === "all" ? "There are no reservations yet." : "No reservations match this filter."
            }
          />
        </div>
      )}

      {cancelTarget && (
        <ConfirmDialog
          title="Cancel this reservation?"
          message={
            "Reservation " + cancelTarget.reservation_id + " will be cancelled and the reader loses the queue place."
          }
          confirmText="Cancel reservation"
          busy={busy}
          onConfirm={handleCancel}
          onCancel={() => setCancelTarget(null)}
        />
      )}
    </div>
  );
}

export default ReservationsPage;