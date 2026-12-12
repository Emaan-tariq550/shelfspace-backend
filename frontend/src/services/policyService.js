import api from "./api.js";

// The answer has data = null when the library has no policy yet.
export function getLibraryPolicy(libraryId) {
  return api.get("/libraries/" + libraryId + "/policy");
}

// SuperAdmin only.
// data = { max_books, borrowing_days, fine_per_day, reservation_allowed,
//          renewal_allowed, max_renewals, renewal_days, block_if_unpaid_fines }
export function saveLibraryPolicy(libraryId, data) {
  return api.put("/libraries/" + libraryId + "/policy", data);
}