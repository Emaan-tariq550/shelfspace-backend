import api from "./api.js";

// ---------- recommendations (Student and Member) ----------

// The answer is a list of { book, score, reasons }.
export function getRecommendations(limit) {
  return api.get("/recommendations", { params: { limit } });
}

// ---------- recommendation settings (SuperAdmin) ----------

// The answer has data = null when nothing is saved yet.
export function getRecommendationSettings() {
  return api.get("/recommendation-settings");
}

// data = { category_weight, history_weight, popularity_weight, availability_weight }
export function saveRecommendationSettings(data) {
  return api.put("/recommendation-settings", data);
}