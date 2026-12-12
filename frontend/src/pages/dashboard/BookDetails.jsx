import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Archive, Plus, BookMarked, CalendarClock } from "lucide-react";
import { useAuth, getHomePath } from "../../context/AuthContext.jsx";
import {
  getBook,
  archiveBook,
  changeCopyStatus,
  fetchReservationQueue,
} from "../../services/bookService.js";
import { borrowBook, reserveBook } from "../../services/loanService.js";
import { fetchMyLibraries } from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDate } from "../../utils/format.js";
import { COPY_STATUS_OPTIONS } from "../../utils/bookConfig.js";
import BookCover from "../../components/BookCover.jsx";
import BookFormModal from "../../components/BookFormModal.jsx";
import AddCopiesModal from "../../components/AddCopiesModal.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import DataTable from "../../components/DataTable.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

function BookDetails() {
  const { bookId } = useParams();
  const { user } = useAuth();
  const isLibrarian = user.role === "Librarian";
  const basePath = getHomePath(user.role);
  const booksPath = basePath + "/books";

  const [book, setBook] = useState(null);
  const [queue, setQueue] = useState([]);
  const [libraryName, setLibraryName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [messageLink, setMessageLink] = useState(null); // { to, text }
  const [actionError, setActionError] = useState("");

  const [showEdit, setShowEdit] = useState(false);
  const [showCopies, setShowCopies] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [busyCopyId, setBusyCopyId] = useState("");
  const [readerAction, setReaderAction] = useState(""); // "borrow" or "reserve"
  const [readerBusy, setReaderBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadBook() {
      setError("");
      try {
        const bookResponse = await getBook(bookId);
        const loadedBook = bookResponse.data.data;

        // Only librarians are allowed to see the reservation queue.
        let loadedQueue = [];
        if (isLibrarian) {
          const queueResponse = await fetchReservationQueue(bookId);
          loadedQueue = queueResponse.data.data;
        }

        // The library name is only a nice extra, so a failure here is ignored.
        let name = "";
        try {
          const libraryResponse = await fetchMyLibraries();
          const found = libraryResponse.data.data.find(
            (library) => library.library_id === loadedBook.library_id
          );
          if (found) name = found.name;
        } catch (err) {
          name = "";
        }

        if (!cancelled) {
          setBook(loadedBook);
          setQueue(loadedQueue);
          setLibraryName(name);
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadBook();
    return () => {
      cancelled = true;
    };
  }, [bookId, isLibrarian, reloadKey]);

  function reload() {
    setReloadKey(reloadKey + 1);
  }

  function handleSaved(text) {
    setShowEdit(false);
    setShowCopies(false);
    setActionError("");
    setMessageLink(null);
    setMessage(text);
    reload();
  }

  async function handleArchive() {
    setArchiving(true);
    setActionError("");
    try {
      const response = await archiveBook(bookId);
      setShowArchive(false);
      setMessageLink(null);
      setMessage(response.data.message);
      reload();
    } catch (err) {
      setShowArchive(false);
      setActionError(getErrorMessage(err));
    } finally {
      setArchiving(false);
    }
  }

  async function handleStatusChange(copy, newStatus) {
    setBusyCopyId(copy.copy_id);
    setActionError("");
    setMessage("");
    setMessageLink(null);
    try {
      const response = await changeCopyStatus(copy.copy_id, newStatus);
      setMessage(response.data.message);
      reload();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusyCopyId("");
    }
  }

  // Student / Member: borrow a copy or join the reservation queue.
  async function handleReaderAction() {
    setReaderBusy(true);
    setActionError("");
    setMessage("");
    setMessageLink(null);
    try {
      if (readerAction === "borrow") {
        const response = await borrowBook(bookId);
        setMessage("Book borrowed. Please return it by " + formatDate(response.data.data.due_date) + ".");
        setMessageLink({ to: basePath + "/loans", text: "View my loans" });
      } else {
        const response = await reserveBook(bookId);
        setMessage(
          "Book reserved. You are number " + response.data.data.queue_position + " in the queue."
        );
        setMessageLink({ to: basePath + "/reservations", text: "View my reservations" });
      }
      setReaderAction("");
      reload();
    } catch (err) {
      setReaderAction("");
      setActionError(getErrorMessage(err));
    } finally {
      setReaderBusy(false);
    }
  }

  const backLink = (
    <Link to={booksPath} className="back-link">
      <ArrowLeft size={18} />
      Back to books
    </Link>
  );

  if (loading) return <Loader text="Loading book..." />;

  if (error) {
    return (
      <div>
        {backLink}
        <Alert type="error">{error}</Alert>
      </div>
    );
  }

  const copyColumns = [
    { key: "copy_id", label: "Copy ID" },
    { key: "barcode", label: "Barcode" },
    { key: "shelf_location", label: "Shelf" },
    { key: "status", label: "Status", render: (copy) => <StatusBadge status={copy.status} /> },
    {
      key: "change",
      label: "Change status",
      render: (copy) => {
        // The backend does not allow changing a borrowed copy by hand.
        if (copy.status === "borrowed") {
          return <span className="muted small">Changes when returned</span>;
        }
        return (
          <select
            className="mini-select"
            value={copy.status}
            disabled={busyCopyId === copy.copy_id}
            onChange={(event) => handleStatusChange(copy, event.target.value)}
            aria-label={"Status of " + copy.copy_id}
          >
            {COPY_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        );
      },
    },
  ];

  const queueColumns = [
    { key: "queue_position", label: "Position" },
    { key: "reservation_id", label: "Reservation" },
    { key: "user_id", label: "Reader" },
    { key: "reservation_date", label: "Reserved on", render: (item) => formatDate(item.reservation_date) },
    { key: "status", label: "Status", render: (item) => <StatusBadge status={item.status} /> },
  ];

  const isArchived = book.status === "archived";
  const hasFreeCopy = book.available_copies > 0;

  return (
    <div>
      {backLink}

      {message && (
        <Alert type="success">
          {message}{" "}
          {messageLink && (
            <Link to={messageLink.to} className="alert-link">
              {messageLink.text}
            </Link>
          )}
        </Alert>
      )}
      {actionError && <Alert type="error">{actionError}</Alert>}

      <div className="panel book-detail">
        <BookCover title={book.title} author={book.author} />
        <div className="book-detail-info">
          <div className="panel-head">
            <h3>{book.title}</h3>
            <StatusBadge status={book.status} />
          </div>
          <p className="muted">by {book.author}</p>

          <ul className="detail-list">
            <li>
              <span>Category</span>
              <strong>{book.category}</strong>
            </li>
            <li>
              <span>ISBN</span>
              <strong>{book.isbn}</strong>
            </li>
            {libraryName && (
              <li>
                <span>Library</span>
                <strong>{libraryName}</strong>
              </li>
            )}
            <li>
              <span>Copies available</span>
              <strong>
                {book.available_copies} of {book.total_copies}
              </strong>
            </li>
          </ul>

          {book.description && <p className="book-description">{book.description}</p>}

          {isLibrarian && (
            <div className="action-row">
              <button className="btn btn-outline" onClick={() => setShowEdit(true)}>
                <Pencil size={18} />
                Edit details
              </button>
              <button className="btn btn-outline" onClick={() => setShowCopies(true)}>
                <Plus size={18} />
                Add copies
              </button>
              {!isArchived && (
                <button className="btn btn-outline" onClick={() => setShowArchive(true)}>
                  <Archive size={18} />
                  Archive
                </button>
              )}
            </div>
          )}

          {!isLibrarian && (
            <div className="action-row">
              {isArchived && <p className="muted">This book is archived and cannot be borrowed.</p>}

              {!isArchived && hasFreeCopy && (
                <button className="btn btn-primary" onClick={() => setReaderAction("borrow")}>
                  <BookMarked size={18} />
                  Borrow this book
                </button>
              )}

              {!isArchived && !hasFreeCopy && (
                <>
                  <button className="btn btn-primary" onClick={() => setReaderAction("reserve")}>
                    <CalendarClock size={18} />
                    Reserve this book
                  </button>
                  <p className="muted small">
                    {book.total_copies === 0
                      ? "This book has no copies yet."
                      : "All copies are out. Reserve it to join the queue."}
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {isLibrarian && (
        <>
          <div className="panel">
            <h3>Copies of this book</h3>
            <DataTable
              columns={copyColumns}
              rows={book.copies || []}
              emptyText="This book has no copies yet. Use Add copies to put the first one on a shelf."
            />
          </div>

          <div className="panel">
            <h3>Reservation queue</h3>
            <DataTable
              columns={queueColumns}
              rows={queue}
              emptyText="Nobody is waiting for this book."
            />
          </div>
        </>
      )}

      {showEdit && (
        <BookFormModal
          book={book}
          categories={[]}
          onClose={() => setShowEdit(false)}
          onSaved={handleSaved}
        />
      )}

      {showCopies && (
        <AddCopiesModal book={book} onClose={() => setShowCopies(false)} onSaved={handleSaved} />
      )}

      {showArchive && (
        <ConfirmDialog
          title="Archive this book?"
          message="Archived books are hidden from readers. Old loans and reservations are kept."
          confirmText="Archive book"
          busy={archiving}
          onConfirm={handleArchive}
          onCancel={() => setShowArchive(false)}
        />
      )}

      {readerAction !== "" && (
        <ConfirmDialog
          title={readerAction === "borrow" ? "Borrow this book?" : "Reserve this book?"}
          message={
            readerAction === "borrow"
              ? "A copy of \"" + book.title + "\" will be issued to you. The library policy decides the due date."
              : "You will join the waiting queue for \"" + book.title + "\". You can cancel the reservation later."
          }
          confirmText={readerAction === "borrow" ? "Borrow" : "Reserve"}
          busy={readerBusy}
          onConfirm={handleReaderAction}
          onCancel={() => setReaderAction("")}
        />
      )}
    </div>
  );
}

export default BookDetails;