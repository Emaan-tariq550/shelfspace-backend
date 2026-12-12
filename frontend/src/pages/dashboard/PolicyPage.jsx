import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listLibraries } from "../../services/adminService.js";
import { getLibraryPolicy } from "../../services/policyService.js";
import { getErrorMessage } from "../../services/api.js";
import PolicyView from "../../components/PolicyView.jsx";
import PolicyForm from "../../components/PolicyForm.jsx";
import Field from "../../components/Field.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// One page for every role:
// SuperAdmin       = edit the policy of any library
// Librarian        = read the policy of their library
// Student / Member = read the rules of the libraries they can use
function PolicyPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "SuperAdmin";

  const [libraries, setLibraries] = useState([]);
  const [loadingLibraries, setLoadingLibraries] = useState(true);
  const [libraryError, setLibraryError] = useState("");

  const [libraryId, setLibraryId] = useState("");
  const [policy, setPolicy] = useState(null); // null = no policy saved
  const [loadingPolicy, setLoadingPolicy] = useState(false);
  const [policyError, setPolicyError] = useState("");
  const [message, setMessage] = useState("");

  // Chooses a library and clears the old policy straight away.
  function chooseLibrary(id) {
    setLibraryId(id);
    setPolicy(null);
    setPolicyError("");
    setMessage("");
    setLoadingPolicy(id !== "");
  }

  // The backend gives each role only the libraries it may use.
  useEffect(() => {
    let cancelled = false;
    listLibraries()
      .then((response) => {
        if (cancelled) return;
        const list = response.data.data;
        setLibraries(list);
        if (list.length === 1) chooseLibrary(list[0].library_id);
      })
      .catch((err) => {
        if (!cancelled) setLibraryError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingLibraries(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (libraryId === "") return;
    let cancelled = false;
    getLibraryPolicy(libraryId)
      .then((response) => {
        if (!cancelled) setPolicy(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) setPolicyError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingPolicy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [libraryId]);

  function handleSaved(text, savedPolicy) {
    setPolicy(savedPolicy);
    setMessage(text);
  }

  let title = "Library Rules";
  let subtitle = "The borrowing, renewal and fine rules of a library.";
  if (isAdmin) {
    title = "Library Policies";
    subtitle = "Set the borrowing, renewal and fine rules of each library.";
  } else if (user.role === "Librarian") {
    title = "Library Policy";
    subtitle = "The rules of your library. Only the SuperAdmin can change them.";
  }

  const chosenLibrary = libraries.find((library) => library.library_id === libraryId);

  if (loadingLibraries) return <Loader text="Loading libraries..." />;

  return (
    <div>
      <h1 className="welcome">{title}</h1>
      <p className="welcome-sub">{subtitle}</p>

      {libraryError && <Alert type="error">{libraryError}</Alert>}
      {message && <Alert type="success">{message}</Alert>}

      {!libraryError && libraries.length === 0 && (
        <div className="panel">
          <p className="muted">
            {isAdmin
              ? "There is no library yet. Create a library first, then set its policy."
              : "No library is available to you right now."}
          </p>
        </div>
      )}

      {libraries.length > 1 && (
        <div className="panel form-panel">
          <Field label="Library">
            <select value={libraryId} onChange={(event) => chooseLibrary(event.target.value)}>
              <option value="">Choose a library</option>
              {libraries.map((library) => (
                <option key={library.library_id} value={library.library_id}>
                  {library.name} ({library.library_id})
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      {libraryId !== "" && (
        <div className="panel form-panel">
          {chosenLibrary && <h3>{chosenLibrary.name}</h3>}

          {loadingPolicy && <Loader text="Loading policy..." />}
          {!loadingPolicy && policyError && <Alert type="error">{policyError}</Alert>}

          {!loadingPolicy && !policyError && policy === null && !isAdmin && (
            <p className="muted">This library has not set its rules yet.</p>
          )}

          {!loadingPolicy && !policyError && policy === null && isAdmin && (
            <Alert type="info">This library has no policy yet. Fill the form to create one.</Alert>
          )}

          {!loadingPolicy && !policyError && policy !== null && !isAdmin && (
            <PolicyView policy={policy} />
          )}

          {!loadingPolicy && !policyError && isAdmin && (
            <PolicyForm
              key={libraryId + "-" + (policy ? policy.policy_id : "new")}
              libraryId={libraryId}
              policy={policy}
              onSaved={handleSaved}
            />
          )}
        </div>
      )}

      {libraries.length > 1 && libraryId === "" && (
        <p className="muted">Choose a library to see its rules.</p>
      )}
    </div>
  );
}

export default PolicyPage;