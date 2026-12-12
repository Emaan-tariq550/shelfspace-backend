import { NavLink, Link, useNavigate } from "react-router-dom";
import { BookOpen, LogOut, Moon, Sun, X } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

function Sidebar({ links, open, onClose }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <aside className={open ? "sidebar open" : "sidebar"}>
      <div className="sidebar-top">
        <Link to="/" className="logo">
          <BookOpen size={24} />
          ShelfSpace
        </Link>
        <button className="sidebar-close" onClick={onClose} aria-label="Close menu">
          <X size={20} />
        </button>
      </div>

      <span className="role-chip">{user.role}</span>

      <nav className="side-nav">
        {links.map((link) => (
          <NavLink
            key={link.path}
            to={link.path}
            // "end" only for the Overview link (like /student), so that
            // Books stays highlighted on /student/books/BOK-00001 too.
            end={link.path.split("/").length === 2}
            className={({ isActive }) => (isActive ? "side-link active" : "side-link")}
          >
            <link.icon size={19} />
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button className="side-link" onClick={toggleTheme}>
          {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
          {theme === "light" ? "Dark mode" : "Light mode"}
        </button>
        <button className="side-link" onClick={handleLogout}>
          <LogOut size={19} />
          Logout
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;