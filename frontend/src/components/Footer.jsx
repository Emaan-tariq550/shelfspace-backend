import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";

function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <a href="#home" className="logo">
              <BookOpen size={26} />
              ShelfSpace
            </a>
            <p className="footer-text">
              Where every book finds its reader. A connected platform for libraries,
              librarians and readers.
            </p>
          </div>
          <div className="footer-links">
            <a href="#home">Home</a>
            <a href="#story">Our Story</a>
            <a href="#how">How It Works</a>
            <a href="#libraries">Libraries</a>
            <Link to="/login">Sign In</Link>
          </div>
        </div>
        <div className="footer-bottom">
          Copyright {year} ShelfSpace. All rights reserved.
        </div>
      </div>
    </footer>
  );
}

export default Footer;