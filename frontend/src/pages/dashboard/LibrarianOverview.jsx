import { useEffect, useState } from "react";
import { BookOpen, Layers, BookMarked, Clock, CalendarClock, Wallet, MapPin, Phone } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  fetchMyLibraries, fetchLibrarySummary, fetchLoans,
  fetchOverdueLoans, fetchReservations, fetchFines,
} from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatMoney } from "../../utils/format.js";
import QuickActions from "../../components/QuickActions.jsx";
import StatCard from "../../components/StatCard.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import Loader from "../../components/Loader.jsx";
import Alert from "../../components/Alert.jsx";
import NoLibraryNotice from "../../components/NoLibraryNotice.jsx";

function LibrarianOverview() {
  const { user } = useAuth();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      if (!user.library_id) {
        setLoading(false);
        return;
      }
      try {
        const [libraries, summary, loans, overdue, reservations, fines] = await Promise.all([
          fetchMyLibraries(),
          fetchLibrarySummary(),
          fetchLoans({ status: "borrowed" }),
          fetchOverdueLoans(),
          fetchReservations({ status: "active" }),
          fetchFines(),
        ]);
        setInfo({
          library: libraries.data.data[0],
          summary: summary.data.data,
          activeCount: loans.data.data.length,
          overdueCount: overdue.data.data.length,
          reservationCount: reservations.data.data.length,
          unpaidCount: fines.data.data.filter((fine) => fine.status !== "paid").length,
          outstanding: fines.data.total_outstanding,
        });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user.library_id]);

  if (loading) return <Loader text="Loading your library..." />;
  if (!user.library_id) return <NoLibraryNotice />;
  if (error) return <Alert type="error">{error}</Alert>;

  const library = info.library;

  return (
    <div>
      <h1 className="welcome">Library Operations</h1>
      <p className="welcome-sub">
        Inventory, circulation and fines for {library ? library.name : "your library"}.
      </p>

      <div className="stat-grid">
        <StatCard icon={BookOpen} label="Books" value={info.summary.total_books}
          note={info.summary.total_copies + " physical copies"} />
        <StatCard icon={Layers} label="Available copies" value={info.summary.available_copies} />
        <StatCard icon={BookMarked} label="Active loans" value={info.activeCount} />
        <StatCard icon={Clock} label="Overdue loans" value={info.overdueCount} />
        <StatCard icon={CalendarClock} label="Active reservations" value={info.reservationCount} />
        <StatCard icon={Wallet} label="Outstanding fines" value={formatMoney(info.outstanding)}
          note={info.unpaidCount + " unpaid fine(s)"} />
      </div>

      <QuickActions role="Librarian" />

      {library && (
        <div className="panel">
          <div className="panel-head">
            <h3>{library.name}</h3>
            <StatusBadge status={library.status} />
          </div>
          <p className="muted">Code: {library.library_code} - Type: {library.library_type}</p>
          <div className="info-line">
            <MapPin size={18} />
            {library.address.street}, {library.address.city}
          </div>
          {library.phone && (
            <div className="info-line">
              <Phone size={18} />
              {library.phone}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default LibrarianOverview;