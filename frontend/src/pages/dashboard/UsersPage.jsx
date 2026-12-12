import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listUsers, changeUserStatus } from "../../services/adminService.js";
import { getErrorMessage } from "../../services/api.js";
import DataTable from "../../components/DataTable.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// These are the role names of the backend. "all" sends no role filter.
const FILTERS = [
  { key: "all", label: "All" },
  { key: "Student", label: "Students" },
  { key: "Member", label: "Members" },
  { key: "Librarian", label: "Librarians" },
  { key: "SuperAdmin", label: "SuperAdmins" },
];

// SuperAdmin: every user, with a switch to deactivate or reactivate accounts.
function UsersPage() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [confirm, setConfirm] = useState(null); // { user, newStatus }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = {};
        if (filter !== "all") params.role = filter;
        const response = await listUsers(params);
        if (!cancelled) setUsers(response.data.data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [filter, reloadKey]);

  async function handleConfirm() {
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      const response = await changeUserStatus(confirm.user.user_id, confirm.newStatus);
      setMessage(response.data.message + ": " + confirm.user.name + " is now " + confirm.newStatus + ".");
      setConfirm(null);
      setReloadKey(reloadKey + 1);
    } catch (err) {
      setConfirm(null);
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // The search box only filters the list that is already loaded.
  const text = search.trim().toLowerCase();
  const shownUsers = users.filter(
    (item) =>
      text === "" ||
      item.name.toLowerCase().includes(text) ||
      item.email.toLowerCase().includes(text) ||
      item.user_id.toLowerCase().includes(text)
  );

  // Backend rules: not yourself, not a SuperAdmin, and not a pending / rejected librarian.
  function canChangeStatus(item) {
    if (item.user_id === currentUser.user_id) return false;
    if (item.role === "SuperAdmin") return false;
    if (item.role === "Librarian" && (item.status === "pending" || item.status === "rejected")) {
      return false;
    }
    return true;
  }

  const columns = [
    { key: "user_id", label: "Id" },
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "role", label: "Role" },
    { key: "phone", label: "Phone", render: (item) => item.phone || "-" },
    { key: "status", label: "Status", render: (item) => <StatusBadge status={item.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (item) => {
        if (!canChangeStatus(item)) return <span className="muted small">-</span>;
        const makeActive = item.status === "inactive";
        return (
          <button
            className={makeActive ? "btn btn-primary btn-small" : "btn btn-outline btn-small"}
            onClick={() => setConfirm({ user: item, newStatus: makeActive ? "active" : "inactive" })}
          >
            {makeActive ? "Activate" : "Deactivate"}
          </button>
        );
      },
    },
  ];

  return (
    <div>
      <h1 className="welcome">Manage Users</h1>
      <p className="welcome-sub">All accounts of the platform. Deactivated users cannot log in.</p>

      {message && <Alert type="success">{message}</Alert>}
      {actionError && <Alert type="error">{actionError}</Alert>}

      <div className="tab-row">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            className={filter === item.key ? "tab active" : "tab"}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <input
            placeholder="Search by name, email or id"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {loading && <Loader text="Loading users..." />}
      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && !error && (
        <div className="panel">
          <DataTable
            columns={columns}
            rows={shownUsers}
            emptyText={users.length === 0 ? "There are no users for this filter." : "No user matches your search."}
          />
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.newStatus === "inactive" ? "Deactivate this user?" : "Activate this user?"}
          message={
            confirm.newStatus === "inactive"
              ? confirm.user.name + " (" + confirm.user.user_id + ") will not be able to log in."
              : confirm.user.name + " (" + confirm.user.user_id + ") will be able to log in again."
          }
          confirmText={confirm.newStatus === "inactive" ? "Deactivate" : "Activate"}
          busy={busy}
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

export default UsersPage;