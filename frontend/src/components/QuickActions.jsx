import { Link } from "react-router-dom";
import { getNavLinks } from "../utils/navigation.js";

function QuickActions({ role }) {
  const links = getNavLinks(role).slice(1).filter((link) => link.group !== "Account");
  return (
    <div className="panel">
      <h3>Quick actions</h3>
      <div className="quick-grid">
        {links.map((link) => (
          <Link key={link.path} to={link.path} className="quick-link">
            <link.icon size={18} />
            {link.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default QuickActions;