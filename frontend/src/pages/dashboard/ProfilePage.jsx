import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listLibraries } from "../../services/adminService.js";
import { updateMyProfile } from "../../services/profileService.js";
import { getErrorMessage } from "../../services/api.js";
import { isValidPhone } from "../../utils/validate.js";
import Field from "../../components/Field.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import InterestsPanel from "../../components/InterestsPanel.jsx";
import Alert from "../../components/Alert.jsx";

// Profile for every role. Name and phone can be changed. Email and role cannot.
function ProfilePage() {
  const { user, updateUser } = useAuth();
  const isReader = user.role === "Student" || user.role === "Member";
  const hasLibrary = user.role === "Student" || user.role === "Librarian";

  const [libraryName, setLibraryName] = useState("");
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || "");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  // The profile only has a library id. We look up the real name (optional).
  useEffect(() => {
    if (!user.library_id) return;
    let cancelled = false;
    listLibraries()
      .then((response) => {
        const found = response.data.data.find((library) => library.library_id === user.library_id);
        if (!cancelled && found) setLibraryName(found.name);
      })
      .catch(() => {
        // The library name is optional, the id is shown instead.
      });
    return () => {
      cancelled = true;
    };
  }, [user.library_id]);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");
    setSuccess("");

    const found = {};
    if (name.trim() === "") found.name = "Name is required";
    if (phone.trim() !== "" && !isValidPhone(phone.trim())) {
      found.phone = "Phone can have only digits, +, - and spaces (at least 7 characters)";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const response = await updateMyProfile(name.trim(), phone.trim());
      updateUser(response.data.data); // so the topbar shows the new name too
      setSuccess(response.data.message);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className="welcome">My Profile</h1>
      <p className="welcome-sub">Your account details.</p>

      <div className="panel form-panel">
        <h3>Account</h3>
        <ul className="detail-list wide">
          <li>
            <span>User id</span>
            <strong>{user.user_id}</strong>
          </li>
          <li>
            <span>Email</span>
            <strong>{user.email}</strong>
          </li>
          <li>
            <span>Role</span>
            <strong>{user.role}</strong>
          </li>
          <li>
            <span>Status</span>
            <StatusBadge status={user.status} />
          </li>
          {hasLibrary && (
            <li>
              <span>Library</span>
              <strong>
                {user.library_id
                  ? libraryName
                    ? libraryName + " (" + user.library_id + ")"
                    : user.library_id
                  : "Not assigned yet"}
              </strong>
            </li>
          )}
          {user.roll_number && (
            <li>
              <span>Roll number</span>
              <strong>{user.roll_number}</strong>
            </li>
          )}
          {user.institution_name && (
            <li>
              <span>Institution</span>
              <strong>{user.institution_name}</strong>
            </li>
          )}
          {user.member_id && (
            <li>
              <span>Member id</span>
              <strong>{user.member_id}</strong>
            </li>
          )}
          {user.employee_id && (
            <li>
              <span>Employee id</span>
              <strong>{user.employee_id}</strong>
            </li>
          )}
          {user.admin_id && (
            <li>
              <span>Admin id</span>
              <strong>{user.admin_id}</strong>
            </li>
          )}
        </ul>
      </div>

      <div className="panel form-panel">
        <h3>Edit profile</h3>
        {success && <Alert type="success">{success}</Alert>}
        {serverError && <Alert type="error">{serverError}</Alert>}

        <form onSubmit={handleSubmit} noValidate>
          <Field label="Name" error={errors.name}>
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </Field>

          <Field label="Phone (optional)" error={errors.phone}>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>

          <p className="hint">Your email and role cannot be changed here.</p>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save profile"}
          </button>
        </form>
      </div>

      {isReader && <InterestsPanel />}
    </div>
  );
}

export default ProfilePage;