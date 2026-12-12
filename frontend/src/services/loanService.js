import api from "./api.js";

// ---------- loans ----------

// params can have: status ("borrowed" or "returned"), user_id
export function listLoans(params) {
  return api.get("/loans", { params });
}

// Only loans that are borrowed and late. Each row also has estimated_fine.
export function listOverdueLoans(params) {
  return api.get("/loans/overdue", { params });
}

export function getLoan(loanId) {
  return api.get("/loans/" + loanId);
}

// A Student or Member borrows for himself. The backend takes the user from the token.
export function borrowBook(bookId) {
  return api.post("/loans", { book_id: bookId });
}

// A Librarian issues a book to a reader. copyId is optional.
export function issueLoan(bookId, userId, copyId) {
  const data = { book_id: bookId, user_id: userId };
  if (copyId) data.copy_id = copyId;
  return api.post("/loans", data);
}

export function returnLoan(loanId) {
  return api.post("/loans/" + loanId + "/return");
}

export function renewLoan(loanId) {
  return api.post("/loans/" + loanId + "/renew");
}

// ---------- reservations ----------

// params can have: status ("active", "fulfilled", "cancelled"), user_id
export function listReservations(params) {
  return api.get("/reservations", { params });
}

export function reserveBook(bookId) {
  return api.post("/reservations", { book_id: bookId });
}

export function cancelReservation(reservationId) {
  return api.post("/reservations/" + reservationId + "/cancel");
}

// ---------- copies (used by the Issue Book form) ----------

export function listAvailableCopies(bookId) {
  return api.get("/books/" + bookId + "/copies", { params: { only_available: true } });
}