import api from "./api.js";

export function fetchLoans(params) {
  return api.get("/loans", { params });
}

export function fetchOverdueLoans() {
  return api.get("/loans/overdue");
}

export function fetchReservations(params) {
  return api.get("/reservations", { params });
}

export function fetchFines(params) {
  return api.get("/fines", { params });
}

export function fetchBooks(params) {
  return api.get("/books", { params });
}

export function fetchMyLibraries() {
  return api.get("/libraries");
}

export function fetchStudentBenefits() {
  return api.get("/student-benefits");
}

export function fetchPlatformSummary() {
  return api.get("/reports/platform-summary");
}

export function fetchPendingLibrarians() {
  return api.get("/librarians/pending");
}
export function fetchLibrarySummary() {
  return api.get("/reports/library-summary");
}