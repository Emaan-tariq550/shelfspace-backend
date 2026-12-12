import { Routes, Route } from "react-router-dom";
import LandingPage from "./pages/LandingPage.jsx";
import Login from "./pages/Login.jsx";
import RegisterStudent from "./pages/RegisterStudent.jsx";
import RegisterMember from "./pages/RegisterMember.jsx";
import LibrarianApplication from "./pages/LibrarianApplication.jsx";
import NotFound from "./pages/NotFound.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import ReaderOverview from "./pages/dashboard/ReaderOverview.jsx";
import LibrarianOverview from "./pages/dashboard/LibrarianOverview.jsx";
import AdminOverview from "./pages/dashboard/AdminOverview.jsx";
import ComingSoon from "./pages/dashboard/ComingSoon.jsx";
import BooksPage from "./pages/dashboard/BooksPage.jsx";
import BookDetails from "./pages/dashboard/BookDetails.jsx";
import LoansPage from "./pages/dashboard/LoansPage.jsx";
import ReservationsPage from "./pages/dashboard/ReservationsPage.jsx";
import IssueBook from "./pages/dashboard/IssueBook.jsx";
import FinesPage from "./pages/dashboard/FinesPage.jsx";
import PaymentsPage from "./pages/dashboard/PaymentsPage.jsx";
import LibrariesPage from "./pages/dashboard/LibrariesPage.jsx";
import UsersPage from "./pages/dashboard/UsersPage.jsx";
import LibrariansPage from "./pages/dashboard/LibrariansPage.jsx";
import BenefitsPage from "./pages/dashboard/BenefitsPage.jsx";
import PolicyPage from "./pages/dashboard/PolicyPage.jsx";
import ProfilePage from "./pages/dashboard/ProfilePage.jsx";
import ReportsPage from "./pages/dashboard/ReportsPage.jsx";
import LogsPage from "./pages/dashboard/LogsPage.jsx";
import RecommendationsPage from "./pages/dashboard/RecommendationsPage.jsx";
import RecommendationSettingsPage from "./pages/dashboard/RecommendationSettingsPage.jsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register/student" element={<RegisterStudent />} />
      <Route path="/register/member" element={<RegisterMember />} />
      <Route path="/apply/librarian" element={<LibrarianApplication />} />

      <Route
        path="/student"
        element={
          <ProtectedRoute role="Student">
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ReaderOverview />} />
        <Route path="books" element={<BooksPage />} />
        <Route path="books/:bookId" element={<BookDetails />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="reservations" element={<ReservationsPage />} />
        <Route path="recommendations" element={<RecommendationsPage />} />
        <Route path="fines" element={<FinesPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="policy" element={<PolicyPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<ComingSoon />} />
      </Route>

      <Route
        path="/member"
        element={
          <ProtectedRoute role="Member">
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ReaderOverview />} />
        <Route path="books" element={<BooksPage />} />
        <Route path="books/:bookId" element={<BookDetails />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="reservations" element={<ReservationsPage />} />
        <Route path="recommendations" element={<RecommendationsPage />} />
        <Route path="fines" element={<FinesPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="policy" element={<PolicyPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<ComingSoon />} />
      </Route>

      <Route
        path="/librarian"
        element={
          <ProtectedRoute role="Librarian">
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<LibrarianOverview />} />
        <Route path="books" element={<BooksPage />} />
        <Route path="books/:bookId" element={<BookDetails />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="reservations" element={<ReservationsPage />} />
        <Route path="issue" element={<IssueBook />} />
        <Route path="fines" element={<FinesPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="policy" element={<PolicyPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<ComingSoon />} />
      </Route>

      <Route
        path="/superadmin"
        element={
          <ProtectedRoute role="SuperAdmin">
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="libraries" element={<LibrariesPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="librarians" element={<LibrariansPage />} />
        <Route path="policies" element={<PolicyPage />} />
        <Route path="benefits" element={<BenefitsPage />} />
        <Route path="recommendation-settings" element={<RecommendationSettingsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<ComingSoon />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;