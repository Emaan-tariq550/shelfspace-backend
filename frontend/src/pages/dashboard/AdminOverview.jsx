
import { useEffect, useState } from "react";
import {
  Library,
  Users,
  UserCheck,
  BookOpen,
  BookMarked,
  Wallet,
} from "lucide-react";

import {
  fetchPlatformSummary,
  fetchPendingLibrarians,
} from "../../services/dashboardService.js";

import { getErrorMessage } from "../../services/api.js";
import { formatMoney } from "../../utils/format.js";

import StatCard from "../../components/StatCard.jsx";
import DataTable from "../../components/DataTable.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";
import QuickActions from "../../components/QuickActions.jsx";

function AdminOverview() {
  const [summary, setSummary] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const [summaryResponse, pendingResponse] = await Promise.all([
          fetchPlatformSummary(),
          fetchPendingLibrarians(),
        ]);

        setSummary(summaryResponse.data.data);
        setPendingCount(pendingResponse.data.data.length);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return <Loader text="Loading platform summary..." />;
  }

  if (error) {
    return <Alert type="error">{error}</Alert>;
  }

  let totalUsers = 0;

  for (const role in summary.users_by_role) {
    totalUsers += summary.users_by_role[role];
  }

  const columns = [
    { key: "library_name", label: "Library" },
    { key: "library_code", label: "Code" },
    { key: "total_books", label: "Books" },
    { key: "total_copies", label: "Copies" },
    { key: "available_copies", label: "Available" },
    { key: "active_loans", label: "Active loans" },
    { key: "overdue_loans", label: "Overdue" },
    {
      key: "fines_outstanding",
      label: "Fines due",
      render: (row) => formatMoney(row.fines_outstanding),
    },
  ];

  return (
    <div>
      <h1 className="welcome">Platform Administration</h1>

      <p className="welcome-sub">
        Libraries, users and activity across all of ShelfSpace.
      </p>

      <div className="stat-grid">
        <StatCard
          icon={Library}
          label="Libraries"
          value={summary.total_libraries}
          note={summary.active_libraries + " active"}
        />

        <StatCard
          icon={Users}
          label="Users"
          value={totalUsers}
        />

        <StatCard
          icon={UserCheck}
          label="Pending librarian applications"
          value={pendingCount}
        />

        <StatCard
          icon={BookOpen}
          label="Books"
          value={summary.total_books}
          note={summary.total_copies + " physical copies"}
        />

        <StatCard
          icon={BookMarked}
          label="Active loans"
          value={summary.active_loans}
          note={summary.total_loans + " loans in total"}
        />

        <StatCard
          icon={Wallet}
          label="Outstanding fines"
          value={formatMoney(summary.total_fines_outstanding)}
        />
      </div>

      <QuickActions role="SuperAdmin" />

      <div className="panel">
        <h3>Users by role</h3>

        <ul className="plain-list">
          {Object.keys(summary.users_by_role).map((role) => (
            <li key={role}>
              {role}: <strong>{summary.users_by_role[role]}</strong>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h3>Libraries</h3>

        <DataTable
          columns={columns}
          rows={summary.libraries}
          emptyText="No libraries have been created yet."
        />
      </div>
    </div>
  );
}

export default AdminOverview;
