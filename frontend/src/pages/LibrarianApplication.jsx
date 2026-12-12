import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import { applyLibrarian } from "../services/authService.js";
import { getErrorMessage } from "../services/api.js";
import { isValidEmail, isValidPhone, MIN_PASSWORD_LENGTH } from "../utils/validate.js";
import AuthLayout from "../components/AuthLayout.jsx";
import Field from "../components/Field.jsx";
import Alert from "../components/Alert.jsx";

function LibrarianApplication() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    employee_id: "",
    library_code: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function validate() {
    const newErrors = {};

    if (form.name.trim() === "") {
      newErrors.name = "Name is required";
    }
    if (form.email.trim() === "") {
      newErrors.email = "Email is required";
    } else if (!isValidEmail(form.email.trim())) {
      newErrors.email = "Enter a valid email address";
    } else if (!form.email.trim().toLowerCase().endsWith("@gmail.com")) {
      newErrors.email = "Librarians must use a Gmail address";
    }
    if (form.phone.trim() !== "" && !isValidPhone(form.phone.trim())) {
      newErrors.phone = "Use at least 7 digits. Only digits, +, - and spaces are allowed";
    }
    if (form.employee_id.trim() === "") {
      newErrors.employee_id = "Employee ID is required";
    }
    if (form.library_code.trim() === "") {
      newErrors.library_code = "Library code is required";
    }
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      newErrors.password = "Password must be at least " + MIN_PASSWORD_LENGTH + " characters";
    }
    if (form.confirmPassword !== form.password) {
      newErrors.confirmPassword = "Passwords do not match";
    }
    return newErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    setError("");
    if (Object.keys(newErrors).length > 0) return;

    const data = {
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      employee_id: form.employee_id.trim(),
      library_code: form.library_code.trim().toUpperCase(),
    };
    if (form.phone.trim() !== "") {
      data.phone = form.phone.trim();
    }

    setLoading(true);
    try {
      await applyLibrarian(data);
      setSubmitted(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <AuthLayout title="Application sent" subtitle="Thank you for applying.">
        <div className="pending-box">
          <Clock size={40} />
          <h3>Waiting for approval</h3>
          <p>
            A SuperAdmin will review your application for the library you chose. You can sign
            in after your application is approved, and you will start in that library.
          </p>
          <Link to="/" className="btn btn-primary btn-pill">
            Back to Home
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Apply as a Librarian" subtitle="Send your application. A SuperAdmin will review it.">
      {error && <Alert type="error">{error}</Alert>}

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Full name" error={errors.name}>
          <input name="name" value={form.name} onChange={handleChange} />
        </Field>

        <Field label="Email" error={errors.email}>
          <input type="email" name="email" value={form.email} onChange={handleChange} />
        </Field>

        <Field label="Phone (optional)" error={errors.phone}>
          <input name="phone" value={form.phone} onChange={handleChange} />
        </Field>

        <Field label="Employee ID" error={errors.employee_id}>
          <input name="employee_id" value={form.employee_id} onChange={handleChange} />
        </Field>

        <Field label="Library code (for example EDU-1234)" error={errors.library_code}>
          <input name="library_code" value={form.library_code} onChange={handleChange} />
        </Field>

        <Field label="Password" error={errors.password}>
          <input type="password" name="password" value={form.password} onChange={handleChange} />
        </Field>

        <Field label="Confirm password" error={errors.confirmPassword}>
          <input
            type="password"
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={handleChange}
          />
        </Field>

        <button type="submit" className="btn btn-primary full" disabled={loading}>
          {loading ? "Sending..." : "Send Application"}
        </button>
      </form>

      <div className="auth-links">
        <p>
          Already approved? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default LibrarianApplication;