import {
  LayoutDashboard,
  BookOpen,
  BookMarked,
  ArrowRightLeft,
  CalendarClock,
  Wallet,
  Receipt,
  User,
  Library,
  Users,
  UserCheck,
  GraduationCap,
  ScrollText,
  FileText,
  History,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";

function readerLinks(base) {
  return [
    { label: "Overview", path: base, icon: LayoutDashboard },
    { label: "Explore Books", path: base + "/books", icon: BookOpen },
    { label: "My Loans", path: base + "/loans", icon: BookMarked },
    { label: "My Reservations", path: base + "/reservations", icon: CalendarClock },
    { label: "Recommended", path: base + "/recommendations", icon: Sparkles },
    { label: "My Fines", path: base + "/fines", icon: Wallet },
    { label: "Payment History", path: base + "/payments", icon: Receipt },
    { label: "Library Rules", path: base + "/policy", icon: ScrollText },
    { label: "Profile", path: base + "/profile", icon: User },
  ];
}

function librarianLinks() {
  const base = "/librarian";
  return [
    { label: "Overview", path: base, icon: LayoutDashboard },
    { label: "Manage Books", path: base + "/books", icon: BookOpen },
    { label: "Issue Books", path: base + "/issue", icon: ArrowRightLeft },
    { label: "Manage Loans", path: base + "/loans", icon: BookMarked },
    { label: "Manage Reservations", path: base + "/reservations", icon: CalendarClock },
    { label: "Manage Fines", path: base + "/fines", icon: Wallet },
    { label: "Record Payments", path: base + "/payments", icon: Receipt },
    { label: "Library Policy", path: base + "/policy", icon: ScrollText },
    { label: "Reports", path: base + "/reports", icon: FileText },
    { label: "Activity Log", path: base + "/logs", icon: History },
    { label: "Profile", path: base + "/profile", icon: User },
  ];
}

function adminLinks() {
  const base = "/superadmin";
  return [
    { label: "Overview", path: base, icon: LayoutDashboard },
    { label: "Libraries", path: base + "/libraries", icon: Library },
    { label: "Users", path: base + "/users", icon: Users },
    { label: "Librarians", path: base + "/librarians", icon: UserCheck },
    { label: "Library Policies", path: base + "/policies", icon: ScrollText },
    { label: "Student Benefits", path: base + "/benefits", icon: GraduationCap },
    { label: "Recommendation Settings", path: base + "/recommendation-settings", icon: SlidersHorizontal },
    { label: "Reports", path: base + "/reports", icon: FileText },
    { label: "Activity Log", path: base + "/logs", icon: History },
    { label: "Profile", path: base + "/profile", icon: User },
  ];
}

export function getNavLinks(role) {
  if (role === "Student") return readerLinks("/student");
  if (role === "Member") return readerLinks("/member");
  if (role === "Librarian") return librarianLinks();
  if (role === "SuperAdmin") return adminLinks();
  return [];
}

export function findNavItem(role, pathname) {
  const cleanPath = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  const links = getNavLinks(role);

  const exact = links.find((link) => link.path === cleanPath);
  if (exact) return exact;

  // Sub pages like /librarian/books/BOK-00001 belong to their parent link.
  // Overview (the base path) is skipped, otherwise every page would match it.
  return links.find(
    (link) => link.path.split("/").length > 2 && cleanPath.startsWith(link.path + "/")
  );
}