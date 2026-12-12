import { BookOpen } from "lucide-react";

const tones = ["tone-forest", "tone-terracotta", "tone-gold"];

// The backend has no cover images, so we draw a designed cover
// from the real title and author. Nothing is invented.
function BookCover({ title, author }) {
  const tone = tones[title.length % tones.length];

  return (
    <div className={"book-cover " + tone}>
      <span className="book-spine"></span>
      <div className="book-cover-body">
        <BookOpen size={22} />
        <strong>{title}</strong>
        <small>{author}</small>
      </div>
    </div>
  );
}

export default BookCover;