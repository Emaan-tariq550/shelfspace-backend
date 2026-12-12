import api from "./api.js";

// ---------- libraries (SuperAdmin) ----------

export function listLibraries() {
  return api.get("/libraries");
}

// data = { name, library_code, library_type, street, city, phone }
export function createLibrary(data) {
  return api.post("/libraries", data);
}

// data = { name, library_type, street, city, phone } (the code cannot be changed)
export function updateLibrary(libraryId, data) {
  return api.put("/libraries/" + libraryId, data);
}

export function activateLibrary(libraryId) {
  return api.post("/libraries/" + libraryId + "/activate");
}

export function deactivateLibrary(libraryId) {
  return api.post("/libraries/" + libraryId + "/deactivate");
}

// ---------- users (SuperAdmin) ----------

// params can have: role ("Student", "Member", "Librarian", "SuperAdmin")
export function listUsers(params) {
  return api.get("/users", { params });
}

// status must be "active" or "inactive"
export function changeUserStatus(userId, status) {
  return api.patch("/users/" + userId + "/status", { status });
}

// ---------- librarians (SuperAdmin) ----------

export function listLibrarians() {
  return api.get("/librarians");
}

// Approving a librarian also gives the library, in ONE step.
// If libraryId is empty, the backend uses the library the librarian applied for.
export function approveLibrarian(userId, libraryId) {
  const body = libraryId ? { library_id: libraryId } : {};
  return api.post("/librarians/" + userId + "/approve", body);
}

export function rejectLibrarian(userId) {
  return api.post("/librarians/" + userId + "/reject");
}

export function assignLibrarian(userId, libraryId) {
  return api.put("/librarians/" + userId + "/assignment", { library_id: libraryId });
}

// ---------- student benefits ----------

// The answer has data = null when nothing is saved yet.
export function getStudentBenefits() {
  return api.get("/student-benefits");
}

// data = { is_active, free_renewal, extra_renewals, reservation_benefit, require_no_unpaid_fines }
export function saveStudentBenefits(data) {
  return api.put("/student-benefits", data);
}