import { Link } from "react-router-dom";
import { Menu } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

function Topbar({ title, onMenu }) {
  const { user } = useAuth();
  const profilePath = "/" + user.role.toLowerCase() + "/profile";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="topbar-menu" onClick={onMenu} aria-label="Open menu">
          <Menu size={22} />
        </button>
        <div>
          <p className="breadcrumb">
            ShelfSpace / {user.role} / {title}
          </p>
          <h2 className="topbar-title">{title}</h2>
        </div>
      </div>

      <Link to={profilePath} className="profile-chip">
        <span className="avatar">{user.name.charAt(0).toUpperCase()}</span>
        <span className="profile-text">
          <strong>{user.name}</strong>
          <small>{user.role}</small>
        </span>
      </Link>
    </header>
  );
}

export default Topbar;