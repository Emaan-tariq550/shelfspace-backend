import api from "./api.js";

// ---------- reports (Librarian and SuperAdmin) ----------
// params can have: library_id (only the SuperAdmin sends it; a Librarian is
// always limited to their own library by the backend) and limit (popular books only).

export function getPopularBooks(params) {
  return api.get("/reports/popular-books", { params });
}

export function getOverdueBooks(params) {
  return api.get("/reports/overdue-books", { params });
}

export function getBorrowingTrends(params) {
  return api.get("/reports/borrowing-trends", { params });
}

// The SuperAdmin must send library_id here. The answer is ONE object, not a list.
export function getLibrarySummary(params) {
  return api.get("/reports/library-summary", { params });
}

// SuperAdmin only.
export function getPlatformSummary() {
  return api.get("/reports/platform-summary");
}

// ---------- CSV files made on the server ----------

// data = { report_type, library_id (optional), limit (optional, popular books only) }
export function exportReport(data) {
  return api.post("/reports/export", data);
}

export function listReportFiles() {
  return api.get("/reports/files");
}

// The answer is { report, rows }. rows are the lines of the saved CSV file.
export function readReportFile(reportId) {
  return api.get("/reports/files/" + reportId);
}

// ---------- activity log ----------

// The answer is a list of text lines: "time | library | user | ACTION | details"
export function listActivityLogs(maxLines) {
  return api.get("/logs", { params: { max_lines: maxLines } });
}