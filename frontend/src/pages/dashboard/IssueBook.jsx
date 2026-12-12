import { useEffect, useState } from "react";
import { searchBooks } from "../../services/bookService.js";
import { issueLoan, listAvailableCopies } from "../../services/loanService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDate } from "../../utils/format.js";
import Field from "../../components/Field.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// Librarian only: give a book to a reader.
function IssueBook() {
  const [books, setBooks] = useState([]);
  const [copies, setCopies] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [userId, setUserId] = useState("");
  const [bookId, setBookId] = useState("");
  const [copyId, setCopyId] = useState("");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Only active books of the librarian's own library come from the backend.
  useEffect(() => {
    searchBooks()
      .then((response) => setBooks(response.data.data))
      .catch((err) => setLoadError(getErrorMessage(err)))
      .finally(() => setLoadingBooks(false));
  }, [reloadKey]);

  // When a book is chosen, load its available copies (optional choice).
  useEffect(() => {
    if (bookId === "") return;
    let cancelled = false;
    listAvailableCopies(bookId)
      .then((response) => {
        if (!cancelled) setCopies(response.data.data);
      })
      .catch(() => {
        if (!cancelled) setCopies([]);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, reloadKey]);

  function handleBookChange(event) {
    setBookId(event.target.value);
    setCopyId("");
    setCopies([]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");
    setSuccess("");

    const found = {};
    if (userId.trim() === "") found.userId = "Reader id is required";
    if (bookId === "") found.bookId = "Please choose a book";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const response = await issueLoan(bookId, userId.trim(), copyId);
      const loan = response.data.data;
      setSuccess(
        "Book issued. Loan " + loan.loan_id + " is due on " + formatDate(loan.due_date) + "."
      );
      setUserId("");
      setBookId("");
      setCopyId("");
      setCopies([]);
      setReloadKey(reloadKey + 1);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loadingBooks) return <Loader text="Loading books..." />;

  return (
    <div>
      <h1 className="welcome">Issue a Book</h1>
      <p className="welcome-sub">Give an available copy to a Student or Member.</p>

      {loadError && <Alert type="error">{loadError}</Alert>}
      {success && <Alert type="success">{success}</Alert>}
      {serverError && <Alert type="error">{serverError}</Alert>}

      <div className="panel form-panel">
        <form onSubmit={handleSubmit} noValidate>
          <Field label="Reader id" error={errors.userId}>
            <input
              placeholder="Example: USR-00001"
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
            />
          </Field>

          <Field label="Book" error={errors.bookId}>
            <select value={bookId} onChange={handleBookChange}>
              <option value="">Choose a book</option>
              {books.map((book) => (
                <option key={book.book_id} value={book.book_id}>
                  {book.title} - {book.available_copies} available
                </option>
              ))}
            </select>
          </Field>

          {bookId !== "" && (
            <Field label="Copy (optional)">
              <select value={copyId} onChange={(event) => setCopyId(event.target.value)}>
                <option value="">Any available copy</option>
                {copies.map((copy) => (
                  <option key={copy.copy_id} value={copy.copy_id}>
                    {copy.copy_id} - barcode {copy.barcode} - shelf {copy.shelf_location}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Issuing..." : "Issue book"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default IssueBook;