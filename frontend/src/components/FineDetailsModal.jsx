import { useEffect, useState } from "react";
import { getFine, listPayments } from "../services/fineService.js";
import { getLoan } from "../services/loanService.js";
import { getBook } from "../services/bookService.js";
import { getErrorMessage } from "../services/api.js";
import { formatDate, formatMoney } from "../utils/format.js";
import Modal from "./Modal.jsx";
import StatusBadge from "./StatusBadge.jsx";
import ReceiptButton from "./ReceiptButton.jsx";
import Loader from "./Loader.jsx";
import Alert from "./Alert.jsx";

// Loads one fine, the book it came from, and the payments made on it.
function FineDetailsModal({ fineId, onClose }) {
  const [fine, setFine] = useState(null);
  const [bookTitle, setBookTitle] = useState("");
  const [payments, setPayments] = useState(null); // null = not loaded yet
  const [error, setError] = useState("");
  const [receiptError, setReceiptError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const fineResponse = await getFine(fineId);
        const loadedFine = fineResponse.data.data;
        if (cancelled) return;
        setFine(loadedFine);

        // The next two are extras. If one fails we simply show less.
        try {
          const loanResponse = await getLoan(loadedFine.loan_id);
          const bookResponse = await getBook(loanResponse.data.data.book_id);
          if (!cancelled) setBookTitle(bookResponse.data.data.title || "");
        } catch {
          // The book title is optional.
        }

        try {
          const paymentsResponse = await listPayments();
          const forThisFine = paymentsResponse.data.data.filter((item) => item.fine_id === fineId);
          if (!cancelled) setPayments(forThisFine);
        } catch {
          // The payment list is optional here.
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [fineId]);

  return (
    <Modal title={"Fine " + fineId} onClose={onClose}>
      {!fine && !error && <Loader text="Loading fine..." />}
      {error && <Alert type="error">{error}</Alert>}
      {receiptError && <Alert type="error">{receiptError}</Alert>}

      {fine && (
        <>
          <ul className="detail-list wide">
            <li>
              <span>Loan</span>
              <strong>{bookTitle ? bookTitle + " (" + fine.loan_id + ")" : fine.loan_id}</strong>
            </li>
            <li>
              <span>Reader</span>
              <strong>{fine.user_id}</strong>
            </li>
            <li>
              <span>Fine amount</span>
              <strong>{formatMoney(fine.amount)}</strong>
            </li>
            <li>
              <span>Paid so far</span>
              <strong>{formatMoney(fine.amount_paid)}</strong>
            </li>
            <li>
              <span>Outstanding</span>
              <strong>{formatMoney(fine.outstanding_amount)}</strong>
            </li>
            <li>
              <span>Status</span>
              <StatusBadge status={fine.status} />
            </li>
            <li>
              <span>Created on</span>
              <strong>{formatDate(fine.created_date)}</strong>
            </li>
            <li>
              <span>Last payment</span>
              <strong>{formatDate(fine.last_payment_date)}</strong>
            </li>
          </ul>

          {payments !== null && (
            <>
              <h4 className="modal-subtitle">Payments on this fine</h4>
              {payments.length === 0 ? (
                <p className="muted">No payment has been recorded for this fine yet.</p>
              ) : (
                <ul className="payment-list">
                  {payments.map((payment) => (
                    <li key={payment.payment_id}>
                      <span>
                        <strong>{formatMoney(payment.amount)}</strong>
                        <span className="muted small">
                          {" "}
                          {payment.method} - {formatDate(payment.payment_date)}
                        </span>
                      </span>
                      <ReceiptButton paymentId={payment.payment_id} onError={setReceiptError} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}

      <div className="modal-actions">
        <button className="btn btn-outline" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}

export default FineDetailsModal;