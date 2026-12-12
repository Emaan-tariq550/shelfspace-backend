import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

function DashboardHome() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <div className="temp-dashboard">
      <div className="temp-card">
        <span className="badge">{user.role}</span>
        <h1>Welcome, {user.name}</h1>
        <p>{user.email}</p>
        {user.library_id && <p>Library: {user.library_id}</p>}
        <p>Account status: {user.status}</p>
        <p className="temp-note">The real dashboard will be built in Phase 3.</p>
        <button className="btn btn-primary" onClick={handleLogout}>
          <LogOut size={18} /> Logout
        </button>
      </div>
    </div>
  );
}

export default DashboardHome;