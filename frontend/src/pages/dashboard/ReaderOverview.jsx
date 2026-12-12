import { useEffect, useState } from "react";
import { BookMarked, Clock, CalendarClock, Wallet, BookOpen } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  fetchLoans,
  fetchOverdueLoans,
  fetchReservations,
  fetchFines,
  fetchBooks,
  fetchStudentBenefits,
} from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDate, formatMoney } from "../../utils/format.js";
import StatCard from "../../components/StatCard.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import DataTable from "../../components/DataTable.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";

function ReaderOverview() {
  const { user } = useAuth();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const [loansResponse, reservationsResponse, finesResponse, overdueResponse, booksResponse] =
          await Promise.all([
            fetchLoans(),
            fetchReservations({ status: "active" }),
            fetchFines(),
            fetchOverdueLoans(),
            fetchBooks(),
          ]);

        let benefits = null;
        if (user.role === "Student") {
          const benefitsResponse = await fetchStudentBenefits();
          benefits = benefitsResponse.data.data;
        }

        const loans = loansResponse.data.data;
        const books = booksResponse.data.data;

        const titles = {};
        for (const book of books) {
          titles[book.book_id] = book.title;
        }

        const activeLoans = loans.filter((loan) => loan.status === "borrowed");
        const overdueLoans = activeLoans.filter((loan) => loan.is_overdue);

        // Late books that are not returned yet have NO real fine. The backend gives an estimate.
        let runningFine = 0;
        for (const loan of overdueResponse.data.data) {
          runningFine = runningFine + loan.estimated_fine;
        }

        setInfo({
          titles: titles,
          recentLoans: loans.slice(-5).reverse(),
          activeCount: activeLoans.length,
          overdueCount: overdueLoans.length,
          reservationCount: reservationsResponse.data.data.length,
          outstanding: finesResponse.data.total_outstanding,
          runningFine: Math.round(runningFine * 100) / 100,
          bookCount: books.length,
          benefits: benefits,
        });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user.role]);

  if (loading) return <Loader text="Loading your overview..." />;
  if (error) return <Alert type="error">{error}</Alert>;

  const columns = [
    {
      key: "book",
      label: "Book",
      render: (loan) => info.titles[loan.book_id] || loan.book_id,
    },
    { key: "borrow_date", label: "Borrowed", render: (loan) => formatDate(loan.borrow_date) },
    { key: "due_date", label: "Due", render: (loan) => formatDate(loan.due_date) },
    {
      key: "status",
      label: "Status",
      render: (loan) => <StatusBadge status={loan.is_overdue ? "overdue" : loan.status} />,
    },
  ];

  return (
    <div>
      <h1 className="welcome">Welcome back, {user.name.split(" ")[0]}</h1>
      <p className="welcome-sub">Here is what is happening with your reading.</p>

      <div className="stat-grid">
        <StatCard icon={BookOpen} label="Books you can browse" value={info.bookCount} />
        <StatCard icon={BookMarked} label="Books borrowed now" value={info.activeCount} />
        <StatCard icon={Clock} label="Overdue loans" value={info.overdueCount} />
        <StatCard icon={CalendarClock} label="Active reservations" value={info.reservationCount} />
        <StatCard
          icon={Wallet}
          label="Outstanding fines"
          value={formatMoney(info.outstanding)}
          note="Pay these at the library desk"
        />
        <StatCard
          icon={Clock}
          label="Late fine so far (estimate)"
          value={formatMoney(info.runningFine)}
          note="Becomes a real fine when the late book is returned"
        />
      </div>

      {info.benefits && (
        <div className="panel">
          <h3>Student benefits</h3>
          {info.benefits.is_active ? (
            <ul className="plain-list">
              <li>
                Your eligibility:{" "}
                <strong>{info.benefits.you_are_eligible ? "You are eligible" : "Not eligible right now"}</strong>
              </li>
              <li>Free renewal: {info.benefits.free_renewal ? "Yes" : "No"}</li>
              <li>Extra renewals: {info.benefits.extra_renewals}</li>
              <li>Reservation benefit: {info.benefits.reservation_benefit ? "Yes" : "No"}</li>
              {info.benefits.require_no_unpaid_fines && (
                <li>You must have no unpaid fines to use these benefits.</li>
              )}
            </ul>
          ) : (
            <p className="muted">Student benefits are switched off right now.</p>
          )}
        </div>
      )}

      <div className="panel">
        <h3>Recent borrowing activity</h3>
        <DataTable
          columns={columns}
          rows={info.recentLoans}
          emptyText="You have not borrowed any books yet."
        />
      </div>
    </div>
  );
}

export default ReaderOverview;