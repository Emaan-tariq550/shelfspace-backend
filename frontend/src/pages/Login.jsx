import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth, getHomePath } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../services/api.js";
import { isValidEmail } from "../utils/validate.js";
import AuthLayout from "../components/AuthLayout.jsx";
import Field from "../components/Field.jsx";
import Alert from "../components/Alert.jsx";

function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const message = location.state ? location.state.message : "";

  if (user) {
    return <Navigate to={getHomePath(user.role)} replace />;
  }

  function validate() {
    const newErrors = {};
    if (email.trim() === "") {
      newErrors.email = "Email is required";
    } else if (!isValidEmail(email.trim())) {
      newErrors.email = "Enter a valid email address";
    }
    if (password === "") {
      newErrors.password = "Password is required";
    }
    return newErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    setError("");
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      navigate(getHomePath(loggedInUser.role));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue to your library.">
      {message && !error && <Alert type="success">{message}</Alert>}
      {error && <Alert type="error">{error}</Alert>}

      <form onSubmit={handleSubmit} noValidate>
        <Field label="Email" error={errors.email}>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </Field>

        <Field label="Password" error={errors.password}>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
          />
        </Field>

        <button type="submit" className="btn btn-primary full" disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="auth-links">
        <p>
          New reader? <Link to="/register/member">Join as a Member</Link> or{" "}
          <Link to="/register/student">as a Student</Link>
        </p>
        <p>
          Want to work in a library? <Link to="/apply/librarian">Apply as a Librarian</Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default Login;