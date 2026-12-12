import { useState } from "react";
import { createLibrary, updateLibrary } from "../services/adminService.js";
import { getErrorMessage } from "../services/api.js";
import { isValidPhone } from "../utils/validate.js";
import Modal from "./Modal.jsx";
import Field from "./Field.jsx";
import Alert from "./Alert.jsx";

// These two values are fixed in the backend (ALL_LIBRARY_TYPES).
const LIBRARY_TYPES = ["educational", "public"];

// Create a library (no library prop) or edit one (library prop).
function LibraryFormModal({ library, onClose, onSaved }) {
  const isEdit = Boolean(library);

  const [name, setName] = useState(library ? library.name : "");
  const [code, setCode] = useState(library ? library.library_code : "");
  const [type, setType] = useState(library ? library.library_type : "");
  const [street, setStreet] = useState(library ? library.address.street : "");
  const [city, setCity] = useState(library ? library.address.city : "");
  const [phone, setPhone] = useState(library && library.phone ? library.phone : "");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const found = {};
    if (name.trim() === "") found.name = "Library name is required";
    if (!isEdit && code.trim() === "") found.code = "Library code is required";
    if (type === "") found.type = "Please choose a library type";
    if (street.trim() === "") found.street = "Street is required";
    if (city.trim() === "") found.city = "City is required";
    if (phone.trim() !== "" && !isValidPhone(phone.trim())) {
      found.phone = "Phone can have only digits, +, - and spaces (at least 7 characters)";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const data = {
      name: name.trim(),
      library_type: type,
      street: street.trim(),
      city: city.trim(),
      phone: phone.trim(),
    };

    setSaving(true);
    try {
      let response;
      if (isEdit) {
        response = await updateLibrary(library.library_id, data);
      } else {
        data.library_code = code.trim();
        response = await createLibrary(data);
      }
      onSaved(response.data.message);
    } catch (err) {
      setServerError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={isEdit ? "Edit " + library.name : "Add a library"} onClose={onClose}>
      {serverError && <Alert type="error">{serverError}</Alert>}

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Library name" error={errors.name}>
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </Field>

        <Field label="Library code" error={errors.code}>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            disabled={isEdit}
            placeholder="A short unique code"
          />
        </Field>
        {isEdit && <p className="hint">The library code cannot be changed after the library is created.</p>}

        <Field label="Library type" error={errors.type}>
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">Choose a type</option>
            {LIBRARY_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Street" error={errors.street}>
          <input value={street} onChange={(event) => setStreet(event.target.value)} />
        </Field>

        <Field label="City" error={errors.city}>
          <input value={city} onChange={(event) => setCity(event.target.value)} />
        </Field>

        <Field label="Phone (optional)" error={errors.phone}>
          <input value={phone} onChange={(event) => setPhone(event.target.value)} />
        </Field>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Save changes" : "Create library"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default LibraryFormModal;