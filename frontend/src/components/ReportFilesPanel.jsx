import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { listReportFiles, readReportFile } from "../services/reportService.js";
import { getErrorMessage } from "../services/api.js";
import { formatDate } from "../utils/format.js";
import { downloadCsv, prettyLabel } from "../utils/csv.js";
import DataTable from "./DataTable.jsx";
import Modal from "./Modal.jsx";
import Loader from "./Loader.jsx";
import Alert from "./Alert.jsx";

// Opens one saved CSV file (the rows come from the backend) and lets the person download it.
function ReportFileModal({ report, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    readReportFile(report.report_id)
      .then((response) => {
        if (!cancelled) setRows(response.data.data.rows);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [report.report_id]);

  // The columns come from the first row of the file.
  const columns =
    rows.length > 0 ? Object.keys(rows[0]).map((key) => ({ key, label: prettyLabel(key) })) : [];

  return (
    <Modal title={report.file_name} onClose={onClose}>
      {loading && <Loader text="Opening file..." />}
      {error && <Alert type="error">{error}</Alert>}

      {!loading && !error && rows.length === 0 && <p className="muted">This file has no rows.</p>}

      {!loading && !error && rows.length > 0 && (
        <DataTable columns={columns} rows={rows} emptyText="This file has no rows." />
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onClose}>
          Close
        </button>
        {!loading && !error && rows.length > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadCsv(report.file_name, rows)}
          >
            <Download size={16} />
            Download CSV
          </button>
        )}
      </div>
    </Modal>
  );
}

// The "Exported files" tab. refreshKey changes after a new export, so the list reloads.
function ReportFilesPanel({ refreshKey }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openFile, setOpenFile] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listReportFiles()
      .then((response) => {
        // The backend sorts oldest first. We show the newest first.
        if (!cancelled) setFiles([...response.data.data].reverse());
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const columns = [
    { key: "report_id", label: "File" },
    { key: "report_type", label: "Report", render: (file) => prettyLabel(file.report_type) },
    {
      key: "library_id",
      label: "Library",
      render: (file) => (file.library_id === "ALL" ? "All libraries" : file.library_id),
    },
    { key: "file_name", label: "File name" },
    { key: "generated_by", label: "Made by" },
    { key: "generated_date", label: "Date", render: (file) => formatDate(file.generated_date) },
    {
      key: "actions",
      label: "Actions",
      render: (file) => (
        <button className="btn btn-outline btn-small" onClick={() => setOpenFile(file)}>
          View
        </button>
      ),
    },
  ];

  if (loading) return <Loader text="Loading exported files..." />;
  if (error) return <Alert type="error">{error}</Alert>;

  return (
    <div className="panel">
      <DataTable
        columns={columns}
        rows={files}
        emptyText="No report has been exported yet. Open a report and choose Export to CSV."
      />
      {openFile && <ReportFileModal report={openFile} onClose={() => setOpenFile(null)} />}
    </div>
  );
}

export default ReportFilesPanel;