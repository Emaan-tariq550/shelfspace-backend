import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listActivityLogs } from "../../services/reportService.js";
import { getErrorMessage } from "../../services/api.js";
import { prettyLabel } from "../../utils/csv.js";
import DataTable from "../../components/DataTable.jsx";
import StatCard from "../../components/StatCard.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

const LINE_OPTIONS = [50, 100, 200, 500];

// One log line looks like:  time | library | user | ACTION | details
// The backend replaces any "|" inside the texts, so splitting is safe.
function parseLine(line) {
  const parts = line.split(" | ");
  return {
    time: parts[0] || "",
    library: parts[1] || "-",
    user: parts[2] || "-",
    action: parts[3] || "",
    details: parts.slice(4).join(" | "),
    original: line,
  };
}

// SuperAdmin = lines of the whole platform
// Librarian  = only the lines of their own library (the backend filters them)
function LogsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "SuperAdmin";

  const [maxLines, setMaxLines] = useState(100);
  const [search, setSearch] = useState("");
  // result = { maxLines, lines }, so an old answer is not shown for a new size
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    listActivityLogs(maxLines)
      .then((response) => {
        if (!cancelled) {
          setError("");
          setResult({ maxLines, lines: response.data.data });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult(null);
          setError(getErrorMessage(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [maxLines]);

  const current = result && result.maxLines === maxLines ? result.lines : null;

  // Newest first, then the search filter.
  let rows = [];
  if (current !== null) {
    rows = current.map(parseLine).reverse();
    const word = search.trim().toLowerCase();
    if (word !== "") {
      rows = rows.filter((row) => row.original.toLowerCase().includes(word));
    }
  }

  const columns = [
    { key: "time", label: "Time (UTC)" },
    { key: "library", label: "Library", render: (row) => (row.library === "-" ? "Platform" : row.library) },
    { key: "user", label: "User" },
    {
      key: "action",
      label: "Action",
      render: (row) => <span className="log-action">{prettyLabel(row.action.toLowerCase())}</span>,
    },
    { key: "details", label: "Details" },
  ];

  return (
    <div>
      <h1 className="welcome">Activity Log</h1>
      <p className="welcome-sub">
        {isAdmin
          ? "The latest important actions on the whole platform."
          : "The latest important actions in your library."}
      </p>

      <div className="toolbar">
        <div className="search-box">
          <input
            placeholder="Search the log (user, action, book, loan...)"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select
          aria-label="Number of lines"
          value={maxLines}
          onChange={(event) => setMaxLines(Number(event.target.value))}
        >
          {LINE_OPTIONS.map((count) => (
            <option key={count} value={count}>
              Last {count} lines
            </option>
          ))}
        </select>
      </div>

      {error && <Alert type="error">{error}</Alert>}
      {!error && current === null && <Loader text="Loading activity log..." />}

      {!error && current !== null && (
        <>
          <div className="stat-grid">
            <StatCard icon={History} label="Lines shown" value={rows.length} />
          </div>
          <div className="panel">
            <DataTable
              columns={columns}
              rows={rows}
              emptyText={
                search.trim() === "" ? "Nothing has been logged yet." : "No log line matches your search."
              }
            />
          </div>
        </>
      )}
    </div>
  );
}

export default LogsPage;