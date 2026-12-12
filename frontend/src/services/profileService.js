import api from "./api.js";

// Only name and phone can be changed. Email and role cannot.
export function updateMyProfile(name, phone) {
  return api.put("/users/me", { name, phone });
}

// Real book categories from the libraries this user can use.
export function listCategories() {
  return api.get("/categories");
}

// Student and Member only.
export function getMyInterests() {
  return api.get("/users/me/interests");
}

export function saveMyInterests(interests) {
  return api.put("/users/me/interests", { interests });
}