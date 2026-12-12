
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
    {
      group: "Overview",
      label: "Dashboard",
      path: base,
      icon: LayoutDashboard,
    },
    {
      group: "Library Operations",
      label: "Books & Inventory",
      path: base + "/books",
      icon: BookOpen,
    },
    {
      group: "Library Operations",
      label: "Issue Books",
      path: base + "/issue",
      icon: ArrowRightLeft,
    },
    {
      group: "Library Operations",
      label: "Loans & Returns",
      path: base + "/loans",
      icon: BookMarked,
    },
    {
      group: "Library Operations",
      label: "Reservations",
      path: base + "/reservations",
      icon: CalendarClock,
    },
    {
      group: "Finance",
      label: "Fines",
      path: base + "/fines",
      icon: Wallet,
    },
    {
      group: "Finance",
      label: "Payments",
      path: base + "/payments",
      icon: Receipt,
    },
    {
      group: "Management",
      label: "Library Policies",
      path: base + "/policy",
      icon: ScrollText,
    },
    {
      group: "Management",
      label: "Reports",
      path: base + "/reports",
      icon: FileText,
    },
    {
      group: "Management",
      label: "Activity Logs",
      path: base + "/logs",
      icon: History,
    },
    {
      group: "Account",
      label: "Profile",
      path: base + "/profile",
      icon: User,
    },
  ];
}

function adminLinks() {
  const base = "/superadmin";

  return [
    {
      group: "Overview",
      label: "Platform Dashboard",
      path: base,
      icon: LayoutDashboard,
    },
    {
      group: "Platform Management",
      label: "Libraries",
      path: base + "/libraries",
      icon: Library,
    },
    {
      group: "Platform Management",
      label: "Users",
      path: base + "/users",
      icon: Users,
    },
    {
      group: "Platform Management",
      label: "Librarians",
      path: base + "/librarians",
      icon: UserCheck,
    },
    {
      group: "Configuration",
      label: "Library Policies",
      path: base + "/policies",
      icon: ScrollText,
    },
    {
      group: "Configuration",
      label: "Student Benefits",
      path: base + "/benefits",
      icon: GraduationCap,
    },
    {
      group: "Configuration",
      label: "Recommendation Settings",
      path: base + "/recommendation-settings",
      icon: SlidersHorizontal,
    },
    {
      group: "Monitoring",
      label: "Reports",
      path: base + "/reports",
      icon: FileText,
    },
    {
      group: "Monitoring",
      label: "Activity Logs",
      path: base + "/logs",
      icon: History,
    },
    {
      group: "Account",
      label: "Profile",
      path: base + "/profile",
      icon: User,
    },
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
  const cleanPath =
    pathname.length > 1
      ? pathname.replace(/\/$/, "")
      : pathname;

  const links = getNavLinks(role);

  const exact = links.find(
    (link) => link.path === cleanPath
  );

  if (exact) return exact;

  // Match nested pages with their parent navigation item.
  // Skip the base dashboard route.
  return links.find(
    (link) =>
      link.path.split("/").length > 2 &&
      cleanPath.startsWith(link.path + "/")
  );
}
