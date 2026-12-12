import api from "./api.js";

// ---------- fines ----------

// params can have: status ("unpaid", "partial", "paid"), user_id
export function listFines(params) {
  return api.get("/fines", { params });
}

export function getFine(fineId) {
  return api.get("/fines/" + fineId);
}

// Librarian only. The backend body is { amount, method }.
export function recordPayment(fineId, amount, method) {
  return api.post("/fines/" + fineId + "/payments", { amount, method });
}

// ---------- payments ----------

// params can have: user_id
export function listPayments(params) {
  return api.get("/payments", { params });
}

export function getPayment(paymentId) {
  return api.get("/payments/" + paymentId);
}

// ---------- receipt ----------

// The backend builds the receipt as a full HTML page.
// A normal link cannot send the login token, so we:
// 1. open the new tab right now (inside the click, so the browser allows it),
// 2. ask the backend for the HTML with Axios,
// 3. show that exact HTML in the tab, without changing it.
export async function openReceipt(paymentId) {
  const receiptTab = window.open("", "_blank");
  if (!receiptTab) {
    const popupError = new Error(
      "Your browser blocked the new tab. Please allow pop-ups for this site and try again."
    );
    popupError.friendly = true;
    throw popupError;
  }

  try {
    const response = await api.get("/payments/" + paymentId + "/receipt", {
      responseType: "text",
      // Keep the answer as plain text. Do not try to read it as JSON.
      transformResponse: [(data) => data],
    });

    const blob = new Blob([response.data], { type: "text/html" });
    const blobUrl = URL.createObjectURL(blob);
    receiptTab.location.href = blobUrl;

    // Free the memory after 10 minutes.
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10 * 60 * 1000);
  } catch (err) {
    receiptTab.close();

    // Because we asked for text, an error message arrives as text too.
    // Turn it back into an object so getErrorMessage can read it.
    if (err.response && typeof err.response.data === "string") {
      try {
        err.response.data = JSON.parse(err.response.data);
      } catch {
        // Not JSON, leave it as it is.
      }
    }
    throw err;
  }
}