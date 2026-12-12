import { Link } from "react-router-dom";
import { BookOpen, Moon, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext.jsx";

function AuthLayout({ title, subtitle, children }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="auth-page">
      <div className="auth-form-side">
        <div className="auth-top">
          <Link to="/" className="auth-logo">
            <BookOpen size={24} />
            ShelfSpace
          </Link>
          <button className="theme-btn" onClick={toggleTheme} aria-label="Change theme">
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>

        <div className="auth-box">
          <h1>{title}</h1>
          <p className="auth-sub">{subtitle}</p>
          {children}
        </div>
      </div>

      <div className="auth-art">
        <BookOpen size={64} />
        <h2>Every book has a story.</h2>
        <p>Where every book finds its reader.</p>
      </div>
    </div>
  );
}

export default AuthLayout;