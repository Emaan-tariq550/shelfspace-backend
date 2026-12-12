import { useEffect, useState } from "react";
import { getPayment } from "../services/fineService.js";
import { getErrorMessage } from "../services/api.js";
import { formatDate, formatMoney } from "../utils/format.js";
import Modal from "./Modal.jsx";
import StatusBadge from "./StatusBadge.jsx";
import ReceiptButton from "./ReceiptButton.jsx";
import Loader from "./Loader.jsx";
import Alert from "./Alert.jsx";

// Loads one payment from the backend and shows all its details.
function PaymentDetailsModal({ paymentId, onClose }) {
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [receiptError, setReceiptError] = useState("");

  useEffect(() => {
    getPayment(paymentId)
      .then((response) => setPayment(response.data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [paymentId]);

  return (
    <Modal title={"Payment " + paymentId} onClose={onClose}>
      {!payment && !error && <Loader text="Loading payment..." />}
      {error && <Alert type="error">{error}</Alert>}
      {receiptError && <Alert type="error">{receiptError}</Alert>}

      {payment && (
        <ul className="detail-list wide">
          <li>
            <span>Receipt number</span>
            <strong>{payment.receipt_number}</strong>
          </li>
          <li>
            <span>Fine</span>
            <strong>{payment.fine_id}</strong>
          </li>
          <li>
            <span>Reader</span>
            <strong>{payment.user_id}</strong>
          </li>
          <li>
            <span>Amount paid</span>
            <strong>{formatMoney(payment.amount)}</strong>
          </li>
          <li>
            <span>Method</span>
            <strong>{payment.method}</strong>
          </li>
          <li>
            <span>Date</span>
            <strong>{formatDate(payment.payment_date)}</strong>
          </li>
          <li>
            <span>Outstanding after payment</span>
            <strong>{formatMoney(payment.outstanding_after)}</strong>
          </li>
          <li>
            <span>Recorded by</span>
            <strong>{payment.librarian_id}</strong>
          </li>
          <li>
            <span>Status</span>
            <StatusBadge status={payment.status} />
          </li>
        </ul>
      )}

      <div className="modal-actions">
        <button className="btn btn-outline" onClick={onClose}>
          Close
        </button>
        {payment && (
          <ReceiptButton
            paymentId={payment.payment_id}
            onError={setReceiptError}
            className="btn btn-primary"
          />
        )}
      </div>
    </Modal>
  );
}

export default PaymentDetailsModal;