import { useEffect, useState } from "react";
import { BookOpen, BookMarked, Clock, CalendarClock, Wallet, MapPin, Phone } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  fetchMyLibraries,
  fetchBooks,
  fetchLoans,
  fetchOverdueLoans,
  fetchReservations,
  fetchFines,
} from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatMoney } from "../../utils/format.js";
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
        const [
          libraryResponse,
          booksResponse,
          loansResponse,
          overdueResponse,
          reservationsResponse,
          finesResponse,
        ] = await Promise.all([
          fetchMyLibraries(),
          fetchBooks(),
          fetchLoans({ status: "borrowed" }),
          fetchOverdueLoans(),
          fetchReservations({ status: "active" }),
          fetchFines(),
        ]);

        const unpaidFines = finesResponse.data.data.filter((fine) => fine.status !== "paid");

        setInfo({
          library: libraryResponse.data.data[0],
          bookCount: booksResponse.data.data.length,
          activeCount: loansResponse.data.data.length,
          overdueCount: overdueResponse.data.data.length,
          reservationCount: reservationsResponse.data.data.length,
          unpaidCount: unpaidFines.length,
          outstanding: finesResponse.data.total_outstanding,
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

  if (!user.library_id) {
    return <NoLibraryNotice />;
  }

  if (error) return <Alert type="error">{error}</Alert>;

  const library = info.library;

  return (
    <div>
      <h1 className="welcome">Welcome back, {user.name.split(" ")[0]}</h1>
      <p className="welcome-sub">You manage {library ? library.name : "your library"}.</p>

      {library && (
        <div className="panel">
          <div className="panel-head">
            <h3>{library.name}</h3>
            <StatusBadge status={library.status} />
          </div>
          <p className="muted">
            Code: {library.library_code} - Type: {library.library_type}
          </p>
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

      <div className="stat-grid">
        <StatCard icon={BookOpen} label="Books in library" value={info.bookCount} />
        <StatCard icon={BookMarked} label="Active loans" value={info.activeCount} />
        <StatCard icon={Clock} label="Overdue loans" value={info.overdueCount} />
        <StatCard icon={CalendarClock} label="Active reservations" value={info.reservationCount} />
        <StatCard
          icon={Wallet}
          label="Outstanding fines"
          value={formatMoney(info.outstanding)}
          note={info.unpaidCount + " unpaid fine(s)"}
        />
      </div>
    </div>
  );
}

export default LibrarianOverview;