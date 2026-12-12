import { useEffect, useState } from "react";
import { getLoan } from "../services/loanService.js";
import { getErrorMessage } from "../services/api.js";
import { formatDate } from "../utils/format.js";
import Modal from "./Modal.jsx";
import StatusBadge from "./StatusBadge.jsx";
import Loader from "./Loader.jsx";
import Alert from "./Alert.jsx";

// Loads one loan from the backend and shows all its details.
function LoanDetailsModal({ loanId, bookTitle, onClose }) {
  const [loan, setLoan] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getLoan(loanId)
      .then((response) => setLoan(response.data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [loanId]);

  return (
    <Modal title={"Loan " + loanId} onClose={onClose}>
      {!loan && !error && <Loader text="Loading loan..." />}
      {error && <Alert type="error">{error}</Alert>}

      {loan && (
        <ul className="detail-list wide">
          <li>
            <span>Book</span>
            <strong>{bookTitle || loan.book_id}</strong>
          </li>
          <li>
            <span>Reader</span>
            <strong>{loan.user_id}</strong>
          </li>
          <li>
            <span>Copy</span>
            <strong>{loan.copy_id}</strong>
          </li>
          <li>
            <span>Borrowed on</span>
            <strong>{formatDate(loan.borrow_date)}</strong>
          </li>
          <li>
            <span>Due date</span>
            <strong>{formatDate(loan.due_date)}</strong>
          </li>
          <li>
            <span>Returned on</span>
            <strong>{formatDate(loan.return_date)}</strong>
          </li>
          <li>
            <span>Renewals used</span>
            <strong>{loan.renewal_count}</strong>
          </li>
          <li>
            <span>Status</span>
            <StatusBadge status={loan.is_overdue ? "overdue" : loan.status} />
          </li>
          {loan.days_overdue > 0 && (
            <li>
              <span>Days late</span>
              <strong>{loan.days_overdue}</strong>
            </li>
          )}
        </ul>
      )}

      <div className="modal-actions">
        <button className="btn btn-outline" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}

export default LoanDetailsModal;