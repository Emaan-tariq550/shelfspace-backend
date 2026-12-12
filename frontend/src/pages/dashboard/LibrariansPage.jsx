import { useEffect, useState } from "react";
import { listLibrarians, listLibraries, rejectLibrarian } from "../../services/adminService.js";
import { getErrorMessage } from "../../services/api.js";
import DataTable from "../../components/DataTable.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import AssignLibraryModal from "../../components/AssignLibraryModal.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// "pending" means the application is waiting for a SuperAdmin decision.
// "unassigned" means approved, but no library yet (old accounts only).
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

// SuperAdmin: approve (and assign a library in the same step) or reject applications.
function LibrariansPage() {
  const [librarians, setLibrarians] = useState([]);
  const [libraries, setLibraries] = useState([]);
  const [filter, setFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [rejecting, setRejecting] = useState(null); // the librarian to reject
  const [assignTo, setAssignTo] = useState(null); // { librarian, mode: "approve" | "assign" }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        // Libraries are loaded too, so we can show real library names.
        const [librarianResponse, libraryResponse] = await Promise.all([
          listLibrarians(),
          listLibraries(),
        ]);
        if (!cancelled) {
          setLibrarians(librarianResponse.data.data);
          setLibraries(libraryResponse.data.data);
        }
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
  }, [reloadKey]);

  function libraryName(libraryId) {
    if (!libraryId) return "Not assigned";
    const found = libraries.find((library) => library.library_id === libraryId);
    return found ? found.name : libraryId;
  }

  async function handleReject() {
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      const response = await rejectLibrarian(rejecting.user_id);
      setMessage(response.data.message + ": " + rejecting.name + ".");
      setRejecting(null);
      setReloadKey(reloadKey + 1);
    } catch (err) {
      setRejecting(null);
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleAssigned(text, wasApproval) {
    setAssignTo(null);
    setActionError("");
    setMessage(text);
    // After an approval we show the Approved tab, so the result is visible.
    if (wasApproval) setFilter("active");
    setReloadKey(reloadKey + 1);
  }

  function matchesFilter(item) {
    if (filter === "all") return true;
    if (filter === "unassigned") return needsLibrary(item);
    return item.status === filter;
  }

  const shownLibrarians = librarians.filter(matchesFilter);
  const pendingCount = librarians.filter((item) => item.status === "pending").length;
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
    { key: "employee_id", label: "Employee id", render: (item) => item.employee_id || "-" },
    { key: "phone", label: "Phone", render: (item) => item.phone || "-" },
    { key: "status", label: "Status", render: (item) => <StatusBadge status={item.status} /> },
    {
      key: "library_id",
      label: "Library",
      render: (item) => {
        if (item.status === "pending") {
          return item.requested_library_id
            ? "Applied for: " + libraryName(item.requested_library_id)
            : "Not chosen";
        }
        return libraryName(item.library_id);
      },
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
                onClick={() => setAssignTo({ librarian: item, mode: "approve" })}
              >
                Approve
              </button>
              <button className="btn btn-outline btn-small" onClick={() => setRejecting(item)}>
                Reject
              </button>
            </div>
          );
        }
        if (item.status === "active") {
          return (
            <button
              className="btn btn-outline btn-small"
              onClick={() => setAssignTo({ librarian: item, mode: "assign" })}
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
        Approve a librarian application and choose the library in one step. Each librarian works in
        exactly one library.
      </p>

      {message && <Alert type="success">{message}</Alert>}
      {actionError && <Alert type="error">{actionError}</Alert>}

      {!loading && !error && unassignedCount > 0 && filter !== "unassigned" && (
        <Alert type="info">
          {unassignedCount} approved librarian(s) still have no library.{" "}
          <button className="alert-link" onClick={() => setFilter("unassigned")}>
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
          librarian={assignTo.librarian}
          libraries={libraries}
          mode={assignTo.mode}
          onClose={() => setAssignTo(null)}
          onSaved={handleAssigned}
        />
      )}
    </div>
  );
}

export default LibrariansPage;