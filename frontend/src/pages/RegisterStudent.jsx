import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerStudent, getEducationalLibraries } from "../services/authService.js";
import { getErrorMessage } from "../services/api.js";
import { isValidEmail, isValidPhone, MIN_PASSWORD_LENGTH } from "../utils/validate.js";
import AuthLayout from "../components/AuthLayout.jsx";
import Field from "../components/Field.jsx";
import Alert from "../components/Alert.jsx";
import Loader from "../components/Loader.jsx";

function RegisterStudent() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    library_id: "",
    institution_name: "",
    roll_number: "",
    password: "",
    confirmPassword: "",
  });
  const [libraries, setLibraries] = useState([]);
  const [librariesLoading, setLibrariesLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getEducationalLibraries()
      .then((response) => setLibraries(response.data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLibrariesLoading(false));
  }, []);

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
    } else if (!email.endsWith(".edu.pk")) {
      newErrors.email = "Students must use an institutional .edu.pk email";
    }
    if (form.phone.trim() !== "" && !isValidPhone(form.phone.trim())) {
      newErrors.phone = "Use at least 7 digits. Only digits, +, - and spaces are allowed";
    }
    if (form.library_id === "") {
      newErrors.library_id = "Please choose your library";
    }
    if (form.institution_name.trim() === "") {
      newErrors.institution_name = "Institution name is required";
    }
    if (form.roll_number.trim() === "") {
      newErrors.roll_number = "Roll number is required";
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
      library_id: form.library_id,
      roll_number: form.roll_number.trim(),
      institution_name: form.institution_name.trim(),
    };
    if (form.phone.trim() !== "") {
      data.phone = form.phone.trim();
    }

    setLoading(true);
    try {
      await registerStudent(data);
      navigate("/login", { state: { message: "Your student account is ready. You can sign in now." } });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Join as a Student" subtitle="Use your institutional email to join your library.">
      {error && <Alert type="error">{error}</Alert>}

      {librariesLoading && <Loader text="Loading libraries..." />}

      {!librariesLoading && libraries.length === 0 && (
        <Alert type="info">
          No educational libraries are available yet, so student registration is not open right now.
        </Alert>
      )}

      {!librariesLoading && libraries.length > 0 && (
        <form onSubmit={handleSubmit} noValidate>
          <Field label="Full name" error={errors.name}>
            <input name="name" value={form.name} onChange={handleChange} />
          </Field>

          <Field label="Institutional email" error={errors.email}>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="name@university.edu.pk"
            />
          </Field>

          <Field label="Phone (optional)" error={errors.phone}>
            <input name="phone" value={form.phone} onChange={handleChange} />
          </Field>

          <Field label="Your library" error={errors.library_id}>
            <select name="library_id" value={form.library_id} onChange={handleChange}>
              <option value="">Choose a library</option>
              {libraries.map((library) => (
                <option key={library.library_id} value={library.library_id}>
                  {library.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Institution name" error={errors.institution_name}>
            <input name="institution_name" value={form.institution_name} onChange={handleChange} />
          </Field>

          <Field label="Roll number" error={errors.roll_number}>
            <input name="roll_number" value={form.roll_number} onChange={handleChange} />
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
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>
      )}

      <div className="auth-links">
        <p>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
        <p>
          Not a student? <Link to="/register/member">Join as a Member</Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default RegisterStudent;