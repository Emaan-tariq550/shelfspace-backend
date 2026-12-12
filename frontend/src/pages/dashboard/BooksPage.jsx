import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useAuth, getHomePath } from "../../context/AuthContext.jsx";
import { searchBooks, fetchCategories } from "../../services/bookService.js";
import { fetchMyLibraries } from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import BookCard from "../../components/BookCard.jsx";
import BookFormModal from "../../components/BookFormModal.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// One page for everyone:
// Student / Member = "Explore Books" (read only)
// Librarian        = "Manage Books" (can also add, edit, archive)
function BooksPage() {
  const { user } = useAuth();
  const isLibrarian = user.role === "Librarian";
  const basePath = getHomePath(user.role);

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // searchText is what the user is typing.
  // filters is what we actually sent to the backend.
  const [searchText, setSearchText] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    category: "",
    libraryId: "",
    includeArchived: false,
  });

  // Categories and libraries are loaded one time (for the filter boxes).
  useEffect(() => {
    fetchCategories()
      .then((response) => setCategories(response.data.data))
      .catch(() => setCategories([]));
    fetchMyLibraries()
      .then((response) => setLibraries(response.data.data))
      .catch(() => setLibraries([]));
  }, []);

  // Books are loaded again whenever a filter changes.
  useEffect(() => {
    let cancelled = false;

    async function loadBooks() {
      setLoading(true);
      setError("");
      try {
        const params = {};
        if (filters.q !== "") params.q = filters.q;
        if (filters.category !== "") params.category = filters.category;
        if (filters.libraryId !== "") params.library_id = filters.libraryId;
        if (filters.includeArchived) params.include_archived = true;

        const response = await searchBooks(params);
        if (!cancelled) setBooks(response.data.data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadBooks();
    return () => {
      cancelled = true;
    };
  }, [filters, reloadKey]);

  function handleSearch(event) {
    event.preventDefault();
    setFilters({ ...filters, q: searchText.trim() });
  }

  function handleSaved(text) {
    setShowForm(false);
    setMessage(text);
    setReloadKey(reloadKey + 1);
  }

  function getLibraryName(libraryId) {
    const found = libraries.find((library) => library.library_id === libraryId);
    return found ? found.name : "";
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="welcome">{isLibrarian ? "Manage Books" : "Explore Books"}</h1>
          <p className="welcome-sub">
            {isLibrarian
              ? "Add books, edit their details and look after the copies on your shelves."
              : "Search the books of the libraries you can use."}
          </p>
        </div>
        {isLibrarian && (
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Plus size={18} />
            Add book
          </button>
        )}
      </div>

      {message && <Alert type="success">{message}</Alert>}

      <form className="toolbar" onSubmit={handleSearch}>
        <div className="search-box">
          <Search size={18} />
          <input
            placeholder="Search by title, author or ISBN"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>

        <select
          value={filters.category}
          onChange={(event) => setFilters({ ...filters, category: event.target.value })}
          aria-label="Category"
        >
          <option value="">All categories</option>
          {categories.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        {libraries.length > 1 && (
          <select
            value={filters.libraryId}
            onChange={(event) => setFilters({ ...filters, libraryId: event.target.value })}
            aria-label="Library"
          >
            <option value="">All libraries</option>
            {libraries.map((library) => (
              <option key={library.library_id} value={library.library_id}>
                {library.name}
              </option>
            ))}
          </select>
        )}

        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      {isLibrarian && (
        <label className="check-line">
          <input
            type="checkbox"
            checked={filters.includeArchived}
            onChange={(event) => setFilters({ ...filters, includeArchived: event.target.checked })}
          />
          Show archived books too
        </label>
      )}

      {loading && <Loader text="Loading books..." />}

      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && !error && books.length === 0 && (
        <div className="empty-box big">
          <h3>No books found</h3>
          <p>
            {isLibrarian
              ? "Try another search, or add the first book of your library."
              : "Try another search or a different category."}
          </p>
        </div>
      )}

      {!loading && !error && books.length > 0 && (
        <>
          <p className="muted result-count">{books.length} book(s)</p>
          <div className="book-grid">
            {books.map((book) => (
              <BookCard
                key={book.book_id}
                book={book}
                to={basePath + "/books/" + book.book_id}
                libraryName={libraries.length > 1 ? getLibraryName(book.library_id) : ""}
              />
            ))}
          </div>
        </>
      )}

      {showForm && (
        <BookFormModal
          book={null}
          categories={categories}
          onClose={() => setShowForm(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

export default BooksPage;