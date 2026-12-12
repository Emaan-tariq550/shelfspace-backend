import { formatMoney } from "../utils/format.js";
import Alert from "./Alert.jsx";
import ReceiptButton from "./ReceiptButton.jsx";

// Green message shown after a librarian records a payment.
// result = response.data.data from the backend: { payment, fine, receipt_url }
function PaymentSavedAlert({ result, onError }) {
  const payment = result.payment;
  const fine = result.fine;

  return (
    <Alert type="success">
      <div className="alert-with-action">
        <span>
          Payment {payment.payment_id} of {formatMoney(payment.amount)} was recorded (receipt{" "}
          {payment.receipt_number}). Outstanding on {fine.fine_id}:{" "}
          {formatMoney(fine.outstanding_amount)}.
        </span>
        <ReceiptButton paymentId={payment.payment_id} onError={onError} />
      </div>
    </Alert>
  );
}

export default PaymentSavedAlert;