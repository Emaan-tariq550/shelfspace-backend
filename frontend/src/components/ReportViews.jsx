import { BookMarked, BookOpen, CalendarClock, Library, Wallet } from "lucide-react";
import { formatDate, formatMoney } from "../utils/format.js";
import DataTable from "./DataTable.jsx";
import StatCard from "./StatCard.jsx";

// Each report type has its own view. They only show what the backend sent.

// ---------- popular books ----------
// rows: { book_id, title, author, category, library_id, times_borrowed }
export function PopularBooksView({ rows, libraryName }) {
  const columns = [
    { key: "title", label: "Book" },
    { key: "author", label: "Author" },
    { key: "category", label: "Category" },
    { key: "library_id", label: "Library", render: (row) => libraryName(row.library_id) },
    { key: "times_borrowed", label: "Times borrowed" },
  ];

  return (
    <div className="panel">
      <DataTable columns={columns} rows={rows} emptyText="No book has been borrowed yet." />
    </div>
  );
}

// ---------- overdue books ----------
// rows: { loan_id, library_id, book_id, title, user_id, user_name, due_date, days_overdue, estimated_fine }
export function OverdueBooksView({ rows, libraryName }) {
  const totalFine = rows.reduce((sum, row) => sum + row.estimated_fine, 0);

  const columns = [
    { key: "loan_id", label: "Loan" },
    { key: "title", label: "Book" },
    { key: "user_name", label: "Reader", render: (row) => row.user_name + " (" + row.user_id + ")" },
    { key: "library_id", label: "Library", render: (row) => libraryName(row.library_id) },
    { key: "due_date", label: "Due date", render: (row) => formatDate(row.due_date) },
    { key: "days_overdue", label: "Days overdue" },
    { key: "estimated_fine", label: "Estimated fine", render: (row) => formatMoney(row.estimated_fine) },
  ];

  return (
    <>
      <div className="stat-grid">
        <StatCard icon={CalendarClock} label="Overdue loans" value={rows.length} />
        <StatCard icon={Wallet} label="Estimated fines" value={formatMoney(totalFine)} />
      </div>
      <div className="panel">
        <DataTable columns={columns} rows={rows} emptyText="There is no overdue book right now." />
      </div>
    </>
  );
}

// ---------- borrowing trends ----------
// rows: { month: "2026-12", loans: 4 }, oldest month first
export function BorrowingTrendsView({ rows }) {
  if (rows.length === 0) {
    return (
      <div className="panel">
        <p className="muted">No book has been borrowed yet, so there is no trend to show.</p>
      </div>
    );
  }

  const mostLoans = Math.max(...rows.map((row) => row.loans));

  return (
    <div className="panel">
      <h3>Loans per month</h3>
      <ul className="trend-list">
        {rows.map((row) => (
          <li key={row.month}>
            <span>{row.month}</span>
            <div className="trend-bar">
              <div
                className="trend-fill"
                style={{ width: (mostLoans > 0 ? (row.loans / mostLoans) * 100 : 0) + "%" }}
              ></div>
            </div>
            <strong>{row.loans}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

// A simple list of label and value lines (same look as the detail popups).
function DetailList({ items }) {
  return (
    <ul className="detail-list wide">
      {items.map((item) => (
        <li key={item[0]}>
          <span>{item[0]}</span>
          <strong>{item[1]}</strong>
        </li>
      ))}
    </ul>
  );
}

// ---------- library summary ----------
// summary is ONE object about one library
export function LibrarySummaryView({ summary }) {
  return (
    <>
      <div className="stat-grid">
        <StatCard icon={BookOpen} label="Books" value={summary.total_books} />
        <StatCard icon={BookMarked} label="Active loans" value={summary.active_loans} />
        <StatCard icon={CalendarClock} label="Overdue loans" value={summary.overdue_loans} />
        <StatCard icon={Wallet} label="Fines outstanding" value={formatMoney(summary.fines_outstanding)} />
      </div>

      <div className="panel">
        <h3>
          {summary.library_name} ({summary.library_code})
        </h3>
        <DetailList
          items={[
            ["Active books", summary.active_books],
            ["Total copies", summary.total_copies],
            ["Available copies", summary.available_copies],
            ["Total loans", summary.total_loans],
            ["Active reservations", summary.active_reservations],
            ["Total fines", formatMoney(summary.total_fines)],
            ["Fines paid", formatMoney(summary.fines_paid)],
            ["Fines outstanding", formatMoney(summary.fines_outstanding)],
          ]}
        />
      </div>
    </>
  );
}

// ---------- platform summary (SuperAdmin) ----------
export function PlatformSummaryView({ summary }) {
  const roleItems = Object.keys(summary.users_by_role).map((role) => [
    role,
    summary.users_by_role[role],
  ]);

  const columns = [
    { key: "library_name", label: "Library" },
    { key: "library_code", label: "Code" },
    { key: "total_books", label: "Books" },
    { key: "total_copies", label: "Copies" },
    { key: "active_loans", label: "Active loans" },
    { key: "overdue_loans", label: "Overdue" },
    { key: "active_reservations", label: "Reservations" },
    { key: "fines_outstanding", label: "Fines outstanding", render: (row) => formatMoney(row.fines_outstanding) },
  ];

  return (
    <>
      <div className="stat-grid">
        <StatCard
          icon={Library}
          label="Libraries"
          value={summary.active_libraries + " active of " + summary.total_libraries}
        />
        <StatCard icon={BookOpen} label="Books" value={summary.total_books} />
        <StatCard icon={BookMarked} label="Active loans" value={summary.active_loans} />
        <StatCard icon={Wallet} label="Fines outstanding" value={formatMoney(summary.total_fines_outstanding)} />
      </div>

      <div className="panel">
        <h3>Users by role</h3>
        <DetailList items={roleItems} />
      </div>

      <div className="panel">
        <h3>Every library</h3>
        <DataTable columns={columns} rows={summary.libraries} emptyText="There is no library yet." />
      </div>
    </>
  );
}