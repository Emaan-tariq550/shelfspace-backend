import axios from "axios";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://shelfspace-backend-cdet-q261t3mbg-emaan-tariq550s-projects.vercel.app"
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = "Bearer " + token;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url;
    if (status === 401 && url !== "/auth/login") {
      localStorage.removeItem("token");
      window.dispatchEvent(new Event("session-expired"));
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error) {
  if (!error.response) {
    return "Cannot reach the server. Please check that the backend is running.";
  }

  const status = error.response.status;
  const data = error.response.data;

  if (status === 500) {
    return "Something went wrong on the server. Please try again.";
  }
  if (status === 503) {
    return "The database is not available right now. Please try again later.";
  }
  if (status === 422 && data && data.fields) {
    return "Please check these fields: " + data.fields.join(", ");
  }
  if (data && data.message) {
    return data.message;
  }
  return "Something went wrong. Please try again.";
}

export default api;