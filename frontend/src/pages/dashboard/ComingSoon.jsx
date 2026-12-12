import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";
import { useAuth, getHomePath } from "../../context/AuthContext.jsx";

// Shown inside the dashboard when the address does not exist.
function ComingSoon() {
  const { user } = useAuth();

  return (
    <div className="empty-box big">
      <SearchX size={36} />
      <h3>Page not found</h3>
      <p>This page does not exist in your dashboard.</p>
      <Link to={getHomePath(user.role)} className="btn btn-primary">
        Back to Overview
      </Link>
    </div>
  );
}

export default ComingSoon;