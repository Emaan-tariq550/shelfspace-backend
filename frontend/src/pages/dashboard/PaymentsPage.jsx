import { useEffect, useState } from "react";
import { Plus, Receipt, Wallet } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listPayments } from "../../services/fineService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDate, formatMoney } from "../../utils/format.js";
import DataTable from "../../components/DataTable.jsx";
import StatCard from "../../components/StatCard.jsx";
import ReceiptButton from "../../components/ReceiptButton.jsx";
import PaymentDetailsModal from "../../components/PaymentDetailsModal.jsx";
import RecordPaymentModal from "../../components/RecordPaymentModal.jsx";
import PaymentSavedAlert from "../../components/PaymentSavedAlert.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// One page for everyone:
// Student / Member = "Payment History" (details and receipt)
// Librarian        = "Record Payments" (history of the library + record a new payment)
function PaymentsPage() {
  const { user } = useAuth();
  const isLibrarian = user.role === "Librarian";

  const [payments, setPayments] = useState([]);
  const [readerId, setReaderId] = useState("");
  const [appliedReaderId, setAppliedReaderId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [savedPayment, setSavedPayment] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [detailsPayment, setDetailsPayment] = useState(null);
  const [showRecord, setShowRecord] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPayments() {
      setLoading(true);
      setError("");
      try {
        const params = {};
        if (isLibrarian && appliedReaderId !== "") params.user_id = appliedReaderId;

        const response = await listPayments(params);
        // The backend sorts oldest first. We show the newest first.
        if (!cancelled) setPayments([...response.data.data].reverse());
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPayments();
    return () => {
      cancelled = true;
    };
  }, [appliedReaderId, isLibrarian, reloadKey]);

  function handleReaderSearch(event) {
    event.preventDefault();
    setAppliedReaderId(readerId.trim());
  }

  function handlePaymentSaved(result) {
    setShowRecord(false);
    setActionError("");
    setSavedPayment(result);
    setReloadKey(reloadKey + 1);
  }

  // Added up from the real payments the backend returned.
  const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);

  const columns = [
    { key: "payment_id", label: "Payment" },
    { key: "receipt_number", label: "Receipt no." },
    { key: "fine_id", label: "Fine" },
  ];

  if (isLibrarian) {
    columns.push({ key: "user_id", label: "Reader" });
  }

  columns.push(
    { key: "amount", label: "Amount", render: (payment) => formatMoney(payment.amount) },
    { key: "method", label: "Method" },
    { key: "payment_date", label: "Date", render: (payment) => formatDate(payment.payment_date) },
    {
      key: "outstanding_after",
      label: "Outstanding after",
      render: (payment) => formatMoney(payment.outstanding_after),
    },
    {
      key: "actions",
      label: "Actions",
      render: (payment) => (
        <div className="row-actions">
          <button className="btn btn-outline btn-small" onClick={() => setDetailsPayment(payment)}>
            Details
          </button>
          <ReceiptButton
            paymentId={payment.payment_id}
            onError={setActionError}
            className="btn btn-primary btn-small"
          />
        </div>
      ),
    }
  );

  return (
    <div>
      <h1 className="welcome">{isLibrarian ? "Record Payments" : "Payment History"}</h1>
      <p className="welcome-sub">
        {isLibrarian
          ? "Record a fine payment received at the desk, and open any receipt."
          : "Every payment recorded for your fines. Open a receipt to view or print it."}
      </p>

      {savedPayment && <PaymentSavedAlert result={savedPayment} onError={setActionError} />}
      {actionError && <Alert type="error">{actionError}</Alert>}

      {isLibrarian && (
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setShowRecord(true)}>
            <Plus size={18} />
            Record a payment
          </button>
        </div>
      )}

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

      {loading && <Loader text="Loading payments..." />}
      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && !error && (
        <>
          <div className="stat-grid">
            <StatCard icon={Receipt} label="Payments in this list" value={payments.length} />
            <StatCard icon={Wallet} label="Total paid in this list" value={formatMoney(totalPaid)} />
          </div>

          <div className="panel">
            <DataTable
              columns={columns}
              rows={payments}
              emptyText={
                appliedReaderId === ""
                  ? "No payment has been recorded yet."
                  : "No payments match this reader."
              }
            />
          </div>
        </>
      )}

      {detailsPayment && (
        <PaymentDetailsModal
          paymentId={detailsPayment.payment_id}
          onClose={() => setDetailsPayment(null)}
        />
      )}

      {showRecord && (
        <RecordPaymentModal onClose={() => setShowRecord(false)} onSaved={handlePaymentSaved} />
      )}
    </div>
  );
}

export default PaymentsPage;