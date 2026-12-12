import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listLoans, listOverdueLoans, returnLoan, renewLoan } from "../../services/loanService.js";
import { searchBooks } from "../../services/bookService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDate, formatMoney } from "../../utils/format.js";
import DataTable from "../../components/DataTable.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import LoanDetailsModal from "../../components/LoanDetailsModal.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "borrowed", label: "Borrowed" },
  { key: "overdue", label: "Overdue" },
  { key: "returned", label: "Returned" },
];

// One page for everyone:
// Student / Member = "My Loans" (can renew)
// Librarian        = "Manage Loans" (can renew and return)
function LoansPage() {
  const { user } = useAuth();
  const isLibrarian = user.role === "Librarian";

  const [loans, setLoans] = useState([]);
  const [bookTitles, setBookTitles] = useState({});
  const [filter, setFilter] = useState("all");
  const [readerId, setReaderId] = useState("");
  const [appliedReaderId, setAppliedReaderId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [confirm, setConfirm] = useState(null); // { type: "return" | "renew", loan }
  const [busy, setBusy] = useState(false);
  const [detailsLoan, setDetailsLoan] = useState(null);

  // Loans only have a book_id, so we load the books once to show real titles.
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

    async function loadLoans() {
      setLoading(true);
      setError("");
      try {
        const params = {};
        if (isLibrarian && appliedReaderId !== "") params.user_id = appliedReaderId;

        let response;
        if (filter === "overdue") {
          response = await listOverdueLoans(params);
        } else {
          if (filter !== "all") params.status = filter;
          response = await listLoans(params);
        }
        if (!cancelled) setLoans(response.data.data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadLoans();
    return () => {
      cancelled = true;
    };
  }, [filter, appliedReaderId, isLibrarian, reloadKey]);

  function handleReaderSearch(event) {
    event.preventDefault();
    setAppliedReaderId(readerId.trim());
  }

  async function handleConfirm() {
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      if (confirm.type === "return") {
        const response = await returnLoan(confirm.loan.loan_id);
        const fine = response.data.data.fine;
        let text = "Book returned.";
        if (fine) text = text + " A fine of " + formatMoney(fine.amount) + " was created.";
        setMessage(text);
      } else {
        const response = await renewLoan(confirm.loan.loan_id);
        setMessage(
          response.data.message + ". New due date: " + formatDate(response.data.data.due_date)
        );
      }
      setConfirm(null);
      setReloadKey(reloadKey + 1);
    } catch (err) {
      setConfirm(null);
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { key: "loan_id", label: "Loan" },
    {
      key: "book_id",
      label: "Book",
      render: (loan) => bookTitles[loan.book_id] || loan.book_id,
    },
  ];

  if (isLibrarian) {
    columns.push({ key: "user_id", label: "Reader" });
  }

  columns.push(
    { key: "borrow_date", label: "Borrowed", render: (loan) => formatDate(loan.borrow_date) },
    { key: "due_date", label: "Due date", render: (loan) => formatDate(loan.due_date) },
    {
      key: "status",
      label: "Status",
      render: (loan) => (
        <>
          <StatusBadge status={loan.is_overdue ? "overdue" : loan.status} />
          {loan.is_overdue && (
            <div className="muted small">
              {loan.days_overdue > 0
                ? loan.days_overdue + " day(s) late"
                : "Past the due time (fine counts full late days)"}
            </div>
          )}
        </>
      ),
    }
  );

  if (filter === "overdue") {
    columns.push({
      key: "estimated_fine",
      label: "Estimated fine",
      render: (loan) => formatMoney(loan.estimated_fine),
    });
  }

  columns.push({
    key: "actions",
    label: "Actions",
    render: (loan) => (
      <div className="row-actions">
        <button className="btn btn-outline btn-small" onClick={() => setDetailsLoan(loan)}>
          Details
        </button>
        {loan.status === "borrowed" && !loan.is_overdue && (
          <button
            className="btn btn-outline btn-small"
            onClick={() => setConfirm({ type: "renew", loan })}
          >
            Renew
          </button>
        )}
        {isLibrarian && loan.status === "borrowed" && (
          <button
            className="btn btn-primary btn-small"
            onClick={() => setConfirm({ type: "return", loan })}
          >
            Return
          </button>
        )}
      </div>
    ),
  });

  return (
    <div>
      <h1 className="welcome">{isLibrarian ? "Manage Loans" : "My Loans"}</h1>
      <p className="welcome-sub">
        {isLibrarian
          ? "See every loan of your library, renew them and take books back."
          : "Your borrowed books, due dates and past loans."}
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

      {isLibrarian && (
        <form className="toolbar" onSubmit={handleReaderSearch}>
          <div className="search-box">
            <input
              placeholder="Filter by reader id (example: USR-00001)"
              value={readerId}
              onChange={(event) => setReaderId(event.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
          {appliedReaderId !== "" && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setReaderId("");
                setAppliedReaderId("");
              }}
            >
              Clear
            </button>
          )}
        </form>
      )}

      {loading && <Loader text="Loading loans..." />}
      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && !error && (
        <div className="panel">
          <DataTable
            columns={columns}
            rows={loans}
            emptyText={
              filter === "all" ? "There are no loans yet." : "No loans match this filter."
            }
          />
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.type === "return" ? "Return this book?" : "Renew this loan?"}
          message={
            confirm.type === "return"
              ? "Loan " +
                confirm.loan.loan_id +
                " will be closed and the copy becomes available. A fine is created if the book is late."
              : "The due date of loan " + confirm.loan.loan_id + " will be extended as the library policy allows."
          }
          confirmText={confirm.type === "return" ? "Return book" : "Renew loan"}
          busy={busy}
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}

      {detailsLoan && (
        <LoanDetailsModal
          loanId={detailsLoan.loan_id}
          bookTitle={bookTitles[detailsLoan.book_id]}
          onClose={() => setDetailsLoan(null)}
        />
      )}
    </div>
  );
}

export default LoansPage;