import api from "./api.js";

export function loginUser(email, password) {
  return api.post("/auth/login", { email, password });
}

export function logoutUser() {
  return api.post("/auth/logout");
}

export function getMyProfile() {
  return api.get("/users/me");
}

export function registerStudent(data) {
  return api.post("/auth/register/student", data);
}

export function registerMember(data) {
  return api.post("/auth/register/member", data);
}

export function applyLibrarian(data) {
  return api.post("/auth/apply/librarian", data);
}

export function getEducationalLibraries() {
  return api.get("/public/libraries", { params: { library_type: "educational" } });
}