import api from "./api.js";

// Search books. params can have: q, category, library_id, include_archived
export function searchBooks(params) {
  return api.get("/books", { params });
}

export function fetchCategories() {
  return api.get("/categories");
}

export function getBook(bookId) {
  return api.get("/books/" + bookId);
}

export function createBook(data) {
  return api.post("/books", data);
}

export function updateBook(bookId, data) {
  return api.put("/books/" + bookId, data);
}

export function archiveBook(bookId) {
  return api.post("/books/" + bookId + "/archive");
}

// copies = [{ barcode, shelf_location }, ...]
export function addCopies(bookId, copies) {
  return api.post("/books/" + bookId + "/copies", { copies });
}

export function changeCopyStatus(copyId, status) {
  return api.patch("/copies/" + copyId + "/status", { status });
}

export function fetchReservationQueue(bookId) {
  return api.get("/books/" + bookId + "/queue");
}