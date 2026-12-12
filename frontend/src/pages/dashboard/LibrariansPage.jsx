
import { useEffect, useState } from "react";
import {
  listLibrarians,
  listLibraries,
  approveLibrarian,
  rejectLibrarian,
} from "../../services/adminService.js";
import { getErrorMessage } from "../../services/api.js";
import DataTable from "../../components/DataTable.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import AssignLibraryModal from "../../components/AssignLibraryModal.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "active", label: "Approved" },
  { key: "unassigned", label: "Needs library" },
  { key: "rejected", label: "Rejected" },
  { key: "inactive", label: "Inactive" },
];

function needsLibrary(item) {
  return item.status === "active" && !item.library_id;
}

function LibrariansPage() {
  const [librarians, setLibrarians] = useState([]);
  const [libraries, setLibraries] = useState([]);
  const [filter, setFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [rejecting, setRejecting] = useState(null);
  const [assignTo, setAssignTo] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [librarianResponse, libraryResponse] = await Promise.all([
          listLibrarians(),
          listLibraries(),
        ]);

        if (!cancelled) {
          setLibrarians(librarianResponse.data.data);
          setLibraries(libraryResponse.data.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function libraryName(libraryId) {
    if (!libraryId) return "Not assigned";

    const found = libraries.find(
      (library) => library.library_id === libraryId
    );

    return found ? found.name : libraryId;
  }

  async function handleApprove(item) {
    setBusy(true);
    setActionError("");
    setMessage("");

    try {
      const response = await approveLibrarian(item.user_id);

      setMessage(response.data.message || "Librarian approved successfully.");
      setFilter("active");
      setReloadKey((previous) => previous + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    setBusy(true);
    setActionError("");
    setMessage("");

    try {
      const response = await rejectLibrarian(rejecting.user_id);

      setMessage(response.data.message + ": " + rejecting.name + ".");
      setRejecting(null);
      setReloadKey((previous) => previous + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleAssigned(text) {
    setAssignTo(null);
    setActionError("");
    setMessage(text);
    setReloadKey((previous) => previous + 1);
  }

  function matchesFilter(item) {
    if (filter === "all") return true;
    if (filter === "unassigned") return needsLibrary(item);
    return item.status === filter;
  }

  const shownLibrarians = librarians.filter(matchesFilter);
  const pendingCount = librarians.filter(
    (item) => item.status === "pending"
  ).length;
  const unassignedCount = librarians.filter(needsLibrary).length;

  function tabCount(key) {
    if (loading || error) return "";
    if (key === "pending") return " (" + pendingCount + ")";
    if (key === "unassigned") return " (" + unassignedCount + ")";
    return "";
  }

  const columns = [
    { key: "user_id", label: "Id" },
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    {
      key: "employee_id",
      label: "Employee id",
      render: (item) => item.employee_id || "-",
    },
    {
      key: "phone",
      label: "Phone",
      render: (item) => item.phone || "-",
    },
    {
      key: "status",
      label: "Status",
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: "library_id",
      label: "Library",
      render: (item) => libraryName(item.library_id),
    },
    {
      key: "actions",
      label: "Actions",
      render: (item) => {
        if (item.status === "pending") {
          return (
            <div className="row-actions">
              <button
                className="btn btn-primary btn-small"
                disabled={busy}
                onClick={() => handleApprove(item)}
              >
                Approve
              </button>

              <button
                className="btn btn-outline btn-small"
                disabled={busy}
                onClick={() => setRejecting(item)}
              >
                Reject
              </button>
            </div>
          );
        }

        if (item.status === "active") {
          return (
            <button
              className="btn btn-outline btn-small"
              onClick={() => setAssignTo(item)}
            >
              {item.library_id ? "Change library" : "Assign library"}
            </button>
          );
        }

        return <span className="muted small">-</span>;
      },
    },
  ];

  return (
    <div>
      <h1 className="welcome">Manage Librarians</h1>

      <p className="welcome-sub">
        Review applications first. Assign a library separately after approval.
      </p>

      {message && <Alert type="success">{message}</Alert>}
      {actionError && <Alert type="error">{actionError}</Alert>}

      {!loading && !error && unassignedCount > 0 && filter !== "unassigned" && (
        <Alert type="info">
          {unassignedCount} approved librarian(s) still need a library.{" "}
          <button
            className="alert-link"
            onClick={() => setFilter("unassigned")}
          >
            Show them
          </button>
        </Alert>
      )}

      <div className="tab-row">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            className={filter === item.key ? "tab active" : "tab"}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
            {tabCount(item.key)}
          </button>
        ))}
      </div>

      {loading && <Loader text="Loading librarians..." />}

      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && !error && (
        <div className="panel">
          <DataTable
            columns={columns}
            rows={shownLibrarians}
            emptyText={
              filter === "pending"
                ? "No application is waiting for a decision."
                : "No librarian matches this filter."
            }
          />
        </div>
      )}

      {rejecting && (
        <ConfirmDialog
          title="Reject this application?"
          message={rejecting.name + "'s application will be rejected."}
          confirmText="Reject"
          busy={busy}
          onConfirm={handleReject}
          onCancel={() => setRejecting(null)}
        />
      )}

      {assignTo && (
        <AssignLibraryModal
          librarian={assignTo}
          libraries={libraries}
          mode="assign"
          onClose={() => setAssignTo(null)}
          onSaved={handleAssigned}
        />
      )}
    </div>
  );
}

export default LibrariansPage;
