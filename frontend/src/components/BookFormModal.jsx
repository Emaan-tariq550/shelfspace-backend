import { useState } from "react";
import { createBook, updateBook } from "../services/bookService.js";
import { getErrorMessage } from "../services/api.js";
import { isValidIsbn } from "../utils/validate.js";
import Modal from "./Modal.jsx";
import Field from "./Field.jsx";
import Alert from "./Alert.jsx";

// Used for both "Add book" (book is null) and "Edit book" (book is given).
function BookFormModal({ book, categories, onClose, onSaved }) {
  const isEdit = book !== null;

  const [form, setForm] = useState({
    title: isEdit ? book.title : "",
    author: isEdit ? book.author : "",
    isbn: isEdit ? book.isbn : "",
    category: isEdit ? book.category : "",
    description: isEdit ? book.description : "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function validate() {
    const found = {};
    if (form.title.trim() === "") found.title = "Title is required";
    if (form.author.trim() === "") found.author = "Author is required";
    if (form.category.trim() === "") found.category = "Category is required";
    if (form.isbn.trim() === "") {
      found.isbn = "ISBN is required";
    } else if (!isValidIsbn(form.isbn)) {
      found.isbn = "ISBN must have 10 or 13 characters (dashes and spaces are ignored)";
    }
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const data = {
        title: form.title.trim(),
        author: form.author.trim(),
        isbn: form.isbn.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
      };
      const response = isEdit ? await updateBook(book.book_id, data) : await createBook(data);
      onSaved(response.data.message);
    } catch (error) {
      setServerError(getErrorMessage(error));
      setSaving(false);
    }
  }

  return (
    <Modal title={isEdit ? "Edit book" : "Add a new book"} onClose={onClose}>
      {serverError && <Alert type="error">{serverError}</Alert>}

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Title" error={errors.title}>
          <input name="title" value={form.title} onChange={handleChange} />
        </Field>
        <Field label="Author" error={errors.author}>
          <input name="author" value={form.author} onChange={handleChange} />
        </Field>
        <Field label="ISBN" error={errors.isbn}>
          <input name="isbn" value={form.isbn} onChange={handleChange} />
        </Field>
        <Field label="Category" error={errors.category}>
          <input
            name="category"
            list="category-options"
            value={form.category}
            onChange={handleChange}
          />
          <datalist id="category-options">
            {categories.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </Field>
        <Field label="Description (optional)">
          <textarea name="description" rows={4} value={form.description} onChange={handleChange} />
        </Field>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Save changes" : "Add book"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default BookFormModal;