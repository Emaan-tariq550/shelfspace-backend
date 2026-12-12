import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listLibraries } from "../../services/adminService.js";
import {
  exportReport,
  getBorrowingTrends,
  getLibrarySummary,
  getOverdueBooks,
  getPlatformSummary,
  getPopularBooks,
} from "../../services/reportService.js";
import { getErrorMessage } from "../../services/api.js";
import {
  BorrowingTrendsView,
  LibrarySummaryView,
  OverdueBooksView,
  PlatformSummaryView,
  PopularBooksView,
} from "../../components/ReportViews.jsx";
import ReportFilesPanel from "../../components/ReportFilesPanel.jsx";
import Field from "../../components/Field.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

// The "key" of each tab is the report_type the backend expects (except "files").
const ALL_TABS = [
  { key: "popular_books", label: "Popular books" },
  { key: "overdue_books", label: "Overdue books" },
  { key: "borrowing_trends", label: "Borrowing trends" },
  { key: "library_summary", label: "Library summary" },
  { key: "platform_summary", label: "Platform summary", adminOnly: true },
  { key: "files", label: "Exported files" },
];

// One page for two roles:
// SuperAdmin = reports of every library (or one library) and the platform
// Librarian  = reports of their own library
function ReportsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "SuperAdmin";
  const tabs = ALL_TABS.filter((item) => isAdmin || !item.adminOnly);

  const [tab, setTab] = useState("popular_books");
  const [libraries, setLibraries] = useState([]);
  const [libraryId, setLibraryId] = useState("");
  const [libraryError, setLibraryError] = useState("");

  const [limitText, setLimitText] = useState("10");
  const [appliedLimit, setAppliedLimit] = useState(10);
  const [limitError, setLimitError] = useState("");

  // result = { key, value }. The key says which request the value belongs to,
  // so an old answer is never shown for a new tab or a new library.
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const [exportError, setExportError] = useState("");
  const [filesKey, setFilesKey] = useState(0);

  const needsLibrary = tab === "library_summary" && isAdmin && libraryId === "";
  const showLibraryPicker = isAdmin && tab !== "files" && tab !== "platform_summary";
  const requestKey =
    tab + "|" + (isAdmin ? libraryId : "") + "|" + (tab === "popular_books" ? appliedLimit : "");
  const current = result && result.key === requestKey ? result.value : null;

  // Library names for the tables (the backend gives each role only its own libraries).
  useEffect(() => {
    let cancelled = false;
    listLibraries()
      .then((response) => {
        if (!cancelled) setLibraries(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) setLibraryError(getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (tab === "files" || needsLibrary) return;

    let cancelled = false;

    async function loadReport() {
      try {
        const params = {};
        if (isAdmin && libraryId !== "") params.library_id = libraryId;
        if (tab === "popular_books") params.limit = appliedLimit;

        let response;
        if (tab === "popular_books") response = await getPopularBooks(params);
        else if (tab === "overdue_books") response = await getOverdueBooks(params);
        else if (tab === "borrowing_trends") response = await getBorrowingTrends(params);
        else if (tab === "library_summary") response = await getLibrarySummary(params);
        else response = await getPlatformSummary();

        if (!cancelled) setResult({ key: requestKey, value: response.data.data });
      } catch (err) {
        if (!cancelled) {
          setResult(null);
          setError(getErrorMessage(err));
        }
      }
    }

    loadReport();
    return () => {
      cancelled = true;
    };
  }, [tab, libraryId, appliedLimit, isAdmin, needsLibrary, requestKey]);

  function libraryName(id) {
    const found = libraries.find((library) => library.library_id === id);
    return found ? found.name : id;
  }

  function chooseTab(key) {
    setTab(key);
    setError("");
    setExportError("");
    setExportMessage("");
  }

  function chooseLibrary(id) {
    setLibraryId(id);
    setError("");
    setExportError("");
    setExportMessage("");
  }

  function applyLimit(event) {
    event.preventDefault();
    const clean = limitText.trim();
    if (!/^\d+$/.test(clean) || Number(clean) < 1) {
      setLimitError("Enter a whole number, 1 or more");
      return;
    }
    setLimitError("");
    setError("");
    setAppliedLimit(Number(clean));
  }

  async function handleExport() {
    setExporting(true);
    setExportError("");
    setExportMessage("");
    try {
      const body = { report_type: tab };
      if (isAdmin && libraryId !== "" && tab !== "platform_summary") body.library_id = libraryId;
      if (tab === "popular_books") body.limit = appliedLimit;

      const response = await exportReport(body);
      const saved = response.data.data;
      setExportMessage(
        "Saved " + saved.rows + " row(s) as " + saved.file_name + " (" + saved.report_id + ")."
      );
      setFilesKey(filesKey + 1);
    } catch (err) {
      setExportError(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <h1 className="welcome">Reports</h1>
      <p className="welcome-sub">
        {isAdmin
          ? "Reports built from the real records of one library or of the whole platform."
          : "Reports built from the real records of your library."}
      </p>

      <div className="tab-row">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            className={tab === item.key ? "tab active" : "tab"}
            onClick={() => chooseTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {libraryError && <Alert type="error">{libraryError}</Alert>}
      {exportError && <Alert type="error">{exportError}</Alert>}
      {exportMessage && (
        <Alert type="success">
          <div className="alert-with-action">
            <span>{exportMessage}</span>
            <button type="button" className="btn btn-outline btn-small" onClick={() => chooseTab("files")}>
              View exported files
            </button>
          </div>
        </Alert>
      )}

      {tab === "files" && <ReportFilesPanel refreshKey={filesKey} />}

      {tab !== "files" && (
        <>
          {showLibraryPicker && (
            <div className="panel form-panel">
              <Field label="Library">
                <select value={libraryId} onChange={(event) => chooseLibrary(event.target.value)}>
                  <option value="">
                    {tab === "library_summary" ? "Choose a library" : "All libraries"}
                  </option>
                  {libraries.map((library) => (
                    <option key={library.library_id} value={library.library_id}>
                      {library.name} ({library.library_id})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}

          {tab === "popular_books" && (
            <form className="toolbar" onSubmit={applyLimit}>
              <div className="search-box">
                <input
                  inputMode="numeric"
                  placeholder="How many books to show"
                  value={limitText}
                  onChange={(event) => setLimitText(event.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Show top books
              </button>
            </form>
          )}
          {limitError && <Alert type="error">{limitError}</Alert>}

          <div className="page-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleExport}
              disabled={exporting || needsLibrary}
            >
              <Download size={18} />
              {exporting ? "Exporting..." : "Export to CSV"}
            </button>
          </div>

          {needsLibrary && <Alert type="info">Choose a library to see its summary.</Alert>}
          {!needsLibrary && error && <Alert type="error">{error}</Alert>}
          {!needsLibrary && !error && current === null && <Loader text="Loading report..." />}

          {!needsLibrary && !error && current !== null && (
            <>
              {tab === "popular_books" && <PopularBooksView rows={current} libraryName={libraryName} />}
              {tab === "overdue_books" && <OverdueBooksView rows={current} libraryName={libraryName} />}
              {tab === "borrowing_trends" && <BorrowingTrendsView rows={current} />}
              {tab === "library_summary" && <LibrarySummaryView summary={current} />}
              {tab === "platform_summary" && <PlatformSummaryView summary={current} />}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default ReportsPage;