
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerMember } from "../services/authService.js";
import { getErrorMessage } from "../services/api.js";
import {
  isValidEmail,
  isValidPhone,
  MIN_PASSWORD_LENGTH,
} from "../utils/validate.js";
import AuthLayout from "../components/AuthLayout.jsx";
import Field from "../components/Field.jsx";
import Alert from "../components/Alert.jsx";

function RegisterMember() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function validate() {
    const newErrors = {};
    const email = form.email.trim().toLowerCase();

    if (form.name.trim() === "") {
      newErrors.name = "Name is required";
    }

    if (email === "") {
      newErrors.email = "Email is required";
    } else if (!isValidEmail(email)) {
      newErrors.email = "Enter a valid email address";
    } else if (!email.endsWith("@gmail.com")) {
      newErrors.email = "Members must use a Gmail address";
    }

    if (form.phone.trim() !== "" && !isValidPhone(form.phone.trim())) {
      newErrors.phone =
        "Use at least 7 digits. Only digits, +, - and spaces are allowed";
    }

    if (form.password.length < MIN_PASSWORD_LENGTH) {
      newErrors.password =
        "Password must be at least " + MIN_PASSWORD_LENGTH + " characters";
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
    };

    if (form.phone.trim() !== "") {
      data.phone = form.phone.trim();
    }

    setLoading(true);

    try {
      await registerMember(data);

      navigate("/login", {
        state: {
          message: "Your account is ready. You can sign in now.",
        },
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Join as a Member"
      subtitle="Use your Gmail address to explore all active libraries."
    >
      {error && <Alert type="error">{error}</Alert>}

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Full name" error={errors.name}>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
          />
        </Field>

        <Field label="Gmail address" error={errors.email}>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="name@gmail.com"
          />
        </Field>

        <Field label="Phone (optional)" error={errors.phone}>
          <input
            name="phone"
            value={form.phone}
            onChange={handleChange}
          />
        </Field>

        <Field label="Password" error={errors.password}>
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
          />
        </Field>

        <Field label="Confirm password" error={errors.confirmPassword}>
          <input
            type="password"
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={handleChange}
          />
        </Field>

        <button
          type="submit"
          className="btn btn-primary full"
          disabled={loading}
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <div className="auth-links">
        <p>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>

        <p>
          Studying at an institution?{" "}
          <Link to="/register/student">Register as a Student</Link>
        </p>

        <p>
          Want to manage a library?{" "}
          <Link to="/apply/librarian">Apply as a Librarian</Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default RegisterMember;
