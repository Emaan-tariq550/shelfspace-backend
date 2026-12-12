import { formatMoney } from "../utils/format.js";

function yesNo(value) {
  return value ? "Yes" : "No";
}

// Read-only list of the rules. All values come from the backend.
function PolicyView({ policy }) {
  return (
    <ul className="detail-list wide">
      <li>
        <span>Maximum books per reader</span>
        <strong>{policy.max_books}</strong>
      </li>
      <li>
        <span>Borrowing period</span>
        <strong>{policy.borrowing_days} day(s)</strong>
      </li>
      <li>
        <span>Fine per late day</span>
        <strong>{formatMoney(policy.fine_per_day)}</strong>
      </li>
      <li>
        <span>Reservations allowed</span>
        <strong>{yesNo(policy.reservation_allowed)}</strong>
      </li>
      <li>
        <span>Renewals allowed</span>
        <strong>{yesNo(policy.renewal_allowed)}</strong>
      </li>
      <li>
        <span>Maximum renewals per loan</span>
        <strong>{policy.max_renewals}</strong>
      </li>
      <li>
        <span>Days added by one renewal</span>
        <strong>{policy.renewal_days}</strong>
      </li>
      <li>
        <span>Block readers who have unpaid fines</span>
        <strong>{yesNo(policy.block_if_unpaid_fines)}</strong>
      </li>
    </ul>
  );
}

export default PolicyView;