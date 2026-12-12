import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getMyProfile } from "../services/authService.js";
import { getNavLinks, findNavItem } from "../utils/navigation.js";
import Sidebar from "../components/Sidebar.jsx";
import Topbar from "../components/Topbar.jsx";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import NoLibraryNotice from "../components/NoLibraryNotice.jsx";

function DashboardLayout() {
  const { user, updateUser } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // The mobile menu closes when the page changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Escape closes the mobile menu.
  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  // A librarian's library can change while they are logged in (the SuperAdmin assigns or
  // moves them). So we ask the backend for fresh data once when the dashboard opens.
  useEffect(() => {
    if (user.role !== "Librarian") return;
    getMyProfile()
      .then((response) => {
        if (response.data.data.library_id !== user.library_id) {
          updateUser(response.data.data);
        }
      })
      .catch(() => {
        // If this fails, the old data stays. Nothing else to do.
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.role]);

  // A librarian without a library can only see the notice and the profile page.
  const blocked =
    user.role === "Librarian" && !user.library_id && !location.pathname.endsWith("/profile");

  const links = getNavLinks(user.role);
  const currentItem = findNavItem(user.role, location.pathname);
  const title = currentItem ? currentItem.label : "Dashboard";

  // The browser tab shows the current page.
  useEffect(() => {
    document.title = title + " | ShelfSpace";
  }, [title]);

  return (
    <div className="dash">
      <Sidebar links={links} open={menuOpen} onClose={() => setMenuOpen(false)} />
      {menuOpen && <div className="overlay" onClick={() => setMenuOpen(false)}></div>}

      <div className="dash-main">
        <Topbar title={title} onMenu={() => setMenuOpen(true)} />
        <main className="dash-content">
          {/* key makes the boundary start fresh on every page change */}
          <ErrorBoundary key={location.pathname}>
            {blocked ? <NoLibraryNotice /> : <Outlet />}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;