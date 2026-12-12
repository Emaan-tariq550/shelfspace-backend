import { createContext, useContext, useEffect, useState } from "react";
import { loginUser, logoutUser, getMyProfile } from "../services/authService.js";

const AuthContext = createContext();

export function getHomePath(role) {
  if (role === "Student") return "/student";
  if (role === "Member") return "/member";
  if (role === "Librarian") return "/librarian";
  if (role === "SuperAdmin") return "/superadmin";
  return "/";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }
    getMyProfile()
      .then((response) => setUser(response.data.data))
      .catch((error) => {
        // Keep the login if the server is only slow or offline.
        const status = error.response?.status;
        if (status === 401 || status === 403) localStorage.removeItem("token");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    function clearUser() {
      setUser(null);
    }
    window.addEventListener("session-expired", clearUser);
    return () => window.removeEventListener("session-expired", clearUser);
  }, []);

  async function login(email, password) {
    const response = await loginUser(email, password);
    localStorage.setItem("token", response.data.data.token);
    setUser(response.data.data.user);
    return response.data.data.user;
  }

  async function logout() {
    try {
      await logoutUser();
    } catch (error) {
      console.log("Logout request failed");
    }
    localStorage.removeItem("token");
    setUser(null);
  }

  // Used after the profile is saved, with the fresh user from the backend.
  function updateUser(newUser) {
    setUser(newUser);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}