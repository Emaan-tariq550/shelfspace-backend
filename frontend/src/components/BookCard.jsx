import { Link } from "react-router-dom";
import BookCover from "./BookCover.jsx";
import StatusBadge from "./StatusBadge.jsx";

function BookCard({ book, to, libraryName }) {
  return (
    <Link to={to} className="book-card">
      <BookCover title={book.title} author={book.author} />
      <div className="book-card-info">
        <h4>{book.title}</h4>
        <p className="muted">{book.author}</p>
        <p className="book-category">{book.category}</p>
        {libraryName && <p className="book-library">{libraryName}</p>}
        <div className="book-card-foot">
          {book.status === "archived" ? (
            <StatusBadge status="archived" />
          ) : book.total_copies === 0 ? (
            <span className="muted small">No copies yet</span>
          ) : (
            <StatusBadge status={book.available_copies > 0 ? "available" : "borrowed"} />
          )}
          {book.total_copies > 0 && (
            <span className="muted small">
              {book.available_copies} of {book.total_copies} available
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export default BookCard;