import { useState } from "react";
import { Receipt } from "lucide-react";
import { openReceipt } from "../services/fineService.js";
import { getErrorMessage } from "../services/api.js";

// Opens the backend receipt in a new tab. Errors are given to onError(text).
function ReceiptButton({ paymentId, onError, className = "btn btn-outline btn-small" }) {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    if (onError) onError("");
    try {
      await openReceipt(paymentId);
    } catch (err) {
      const text = err.friendly ? err.message : getErrorMessage(err);
      if (onError) onError(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className={className} onClick={handleClick} disabled={busy}>
      <Receipt size={16} />
      {busy ? "Opening..." : "View receipt"}
    </button>
  );
}

export default ReceiptButton;