import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import {
  listLibraries,
  activateLibrary,
  deactivateLibrary,
} from "../../services/adminService.js";
import { getErrorMessage } from "../../services/api.js";
import DataTable from "../../components/DataTable.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import LibraryFormModal from "../../components/LibraryFormModal.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// SuperAdmin: all libraries of the platform.
function LibrariesPage() {
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [formLibrary, setFormLibrary] = useState(null); // library to edit
  const [showCreate, setShowCreate] = useState(false);
  const [confirm, setConfirm] = useState(null); // { library, turnOn }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await listLibraries();
        if (!cancelled) setLibraries(response.data.data);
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

  function handleSaved(text) {
    setShowCreate(false);
    setFormLibrary(null);
    setActionError("");
    setMessage(text);
    setReloadKey(reloadKey + 1);
  }

  async function handleConfirm() {
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      const response = confirm.turnOn
        ? await activateLibrary(confirm.library.library_id)
        : await deactivateLibrary(confirm.library.library_id);
      setMessage(response.data.message);
      setConfirm(null);
      setReloadKey(reloadKey + 1);
    } catch (err) {
      setConfirm(null);
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { key: "library_id", label: "Id" },
    { key: "library_code", label: "Code" },
    { key: "name", label: "Name" },
    { key: "library_type", label: "Type" },
    {
      key: "address",
      label: "Address",
      render: (library) => library.address.street + ", " + library.address.city,
    },
    { key: "phone", label: "Phone", render: (library) => library.phone || "-" },
    { key: "status", label: "Status", render: (library) => <StatusBadge status={library.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (library) => (
        <div className="row-actions">
          <button className="btn btn-outline btn-small" onClick={() => setFormLibrary(library)}>
            Edit
          </button>
          {library.status === "active" ? (
            <button
              className="btn btn-outline btn-small"
              onClick={() => setConfirm({ library, turnOn: false })}
            >
              Deactivate
            </button>
          ) : (
            <button
              className="btn btn-primary btn-small"
              onClick={() => setConfirm({ library, turnOn: true })}
            >
              Activate
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <h1 className="welcome">Manage Libraries</h1>
      <p className="welcome-sub">Create libraries, edit their details and switch them on or off.</p>

      {message && <Alert type="success">{message}</Alert>}
      {actionError && <Alert type="error">{actionError}</Alert>}

      <div className="page-actions">
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={18} />
          Add a library
        </button>
      </div>

      {loading && <Loader text="Loading libraries..." />}
      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && !error && (
        <div className="panel">
          <DataTable
            columns={columns}
            rows={libraries}
            emptyText="There is no library yet. Use Add a library to create the first one."
          />
        </div>
      )}

      {showCreate && <LibraryFormModal onClose={() => setShowCreate(false)} onSaved={handleSaved} />}

      {formLibrary && (
        <LibraryFormModal
          library={formLibrary}
          onClose={() => setFormLibrary(null)}
          onSaved={handleSaved}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.turnOn ? "Activate this library?" : "Deactivate this library?"}
          message={
            confirm.turnOn
              ? confirm.library.name + " will be active again."
              : confirm.library.name +
                " will be switched off. Check how your backend treats an inactive library before using this on a library with live loans."
          }
          confirmText={confirm.turnOn ? "Activate" : "Deactivate"}
          busy={busy}
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

export default LibrariesPage;