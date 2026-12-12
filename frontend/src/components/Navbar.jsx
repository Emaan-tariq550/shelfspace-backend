
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Menu, X, Moon, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext.jsx";
import { useAuth, getHomePath } from "../context/AuthContext.jsx";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  useEffect(() => {
    function checkScroll() {
      setScrolled(window.scrollY > 40);
    }
    window.addEventListener("scroll", checkScroll);
    return () => window.removeEventListener("scroll", checkScroll);
  }, []);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className={scrolled ? "navbar scrolled" : "navbar"}>
      <div className="container nav-inner">
        <a href="#home" className="logo">
          <BookOpen size={26} />
          ShelfSpace
        </a>

        <div className={menuOpen ? "nav-menu open" : "nav-menu"}>
          <a href="#home" onClick={closeMenu}>Home</a>
          <a href="#story" onClick={closeMenu}>Our Story</a>
          <a href="#how" onClick={closeMenu}>How It Works</a>
          <a href="#libraries" onClick={closeMenu}>Explore Libraries</a>

          {user ? (
            <Link
              to={getHomePath(user.role)}
              className="btn btn-gold btn-pill"
              onClick={closeMenu}
            >
              My Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" onClick={closeMenu}>
                Sign In
              </Link>

              <Link to="/apply/librarian" onClick={closeMenu}>
                Apply as Librarian
              </Link>

              <Link
                to="/register/member"
                className="btn btn-gold btn-pill"
                onClick={closeMenu}
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <div className="nav-tools">
          <button
            className="icon-btn"
            onClick={toggleTheme}
            aria-label="Change theme"
          >
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>

          <button
            className="icon-btn menu-btn"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Open menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
