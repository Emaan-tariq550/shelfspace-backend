
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  ClipboardList,
  Clock,
  GraduationCap,
  Lock,
  MapPin,
  Network,
  Phone,
  Search,
  ShieldCheck,
  Users,
  BookMarked,
  BarChart3,
  BookOpen,
  CalendarCheck,
} from "lucide-react";
import api from "../services/api.js";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import Loader from "../components/Loader.jsx";
import Reveal from "../components/Reveal.jsx";
import "./landing.css";

const painPoints = [
  {
    icon: ClipboardList,
    text: "Keeping track of every book copy, its availability and shelf location.",
  },
  {
    icon: Clock,
    text: "Managing issue dates, returns, renewals and overdue fines.",
  },
  {
    icon: Users,
    text: "Handling reader accounts, reservations and borrowing requests.",
  },
  {
    icon: Lock,
    text: "Maintaining separate access, policies and records for each library.",
  },
];

const ideas = [
  {
    icon: Building2,
    title: "Centralized Administration",
    text: "Manage multiple libraries, librarians and users from one platform, while each library keeps its own books and rules.",
  },
  {
    icon: ClipboardList,
    title: "Inventory and Circulation",
    text: "Track individual book copies, manage issue and return operations, handle reservations and record fines.",
  },
  {
    icon: BarChart3,
    title: "Reports and Oversight",
    text: "Monitor library activity, user accounts, borrowing records and operational performance through organized dashboards.",
  },
  {
    icon: Network,
    title: "Connected Reader Services",
    text: "Members and students can discover books, reserve available titles, track loans and receive recommendations.",
  },
];

const steps = [
  {
    title: "Set up libraries",
    text: "The SuperAdmin creates libraries, manages their information and establishes library-specific policies.",
  },
  {
    title: "Manage librarian access",
    text: "Librarian applications are reviewed and approved before they can manage their assigned library.",
  },
  {
    title: "Organize book inventory",
    text: "Librarians add books, manage individual copies and keep availability records updated.",
  },
  {
    title: "Handle daily circulation",
    text: "Librarians issue books, process returns, manage renewals and keep borrowing records organized.",
  },
  {
    title: "Manage reservations and fines",
    text: "Track waiting lists, overdue books, applicable fines and recorded payments.",
  },
  {
    title: "Monitor library activity",
    text: "Use dashboards and reports to review library operations, accounts and platform activity.",
  },
];

const roles = [
  {
    icon: ShieldCheck,
    title: "SuperAdmin",
    points: [
      "Creates and manages multiple libraries",
      "Approves librarian applications",
      "Controls library policies and student benefits",
      "Monitors platform-wide activity and reports",
    ],
  },
  {
    icon: BookMarked,
    title: "Librarian",
    points: [
      "Manages books and individual copies",
      "Processes book issues and returns",
      "Handles reservations and overdue records",
      "Records fines and payment activity",
    ],
  },
  {
    icon: Users,
    title: "Member",
    points: [
      "Registers with a Gmail address",
      "Browses active libraries",
      "Searches and reserves books",
      "Tracks loans, fines and receipts",
    ],
  },
  {
    icon: GraduationCap,
    title: "Student",
    points: [
      "Registers with an institutional email",
      "Uses an assigned educational library",
      "Borrows, reserves and renews books",
      "Gets access to configured student benefits",
    ],
  },
];

function BookArch({ className = "" }) {
  return (
    <div className={"arch " + className}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => (
        <span key={number} className="spine"></span>
      ))}
    </div>
  );
}

function LandingPage() {
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/public/libraries")
      .then((response) => setLibraries(response.data.data))
      .catch(() =>
        setError(
          "We could not load the libraries right now. Please try again later."
        )
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <Navbar />

      {/* Hero Section */}
      <section id="home" className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">
              Multi-Library Management System
            </span>

            <h1>Run every library from one place.</h1>

            <p>
              Manage library inventory, book circulation, reservations,
              fines and multiple library operations through one connected
              platform, with reader services built in.
            </p>

            <div className="hero-buttons">
              <a href="#idea" className="btn btn-gold btn-pill">
                Explore Features <ArrowRight size={18} />
              </a>

              <a href="#libraries" className="btn btn-line-light btn-pill">
                Explore Libraries
              </a>
            </div>
          </div>

          <div className="hero-visual">
            <BookArch />
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section id="story" className="section">
        <div className="container split">
          <Reveal>
            <BookArch className="arch-light mirror" />
          </Reveal>

          <Reveal delay={150}>
            <span className="eyebrow">The problem</span>

            <h2 className="big-title">
              Managing a library takes more than organizing books.
            </h2>

            <p className="lead">
              Behind every library, there are daily operations that need
              attention. Librarians manage book copies, borrowing records,
              due dates, reservations and reader accounts. When these
              activities are handled through notebooks and disconnected
              tools, managing everything becomes difficult.
            </p>

            <ul className="pain-list">
              {painPoints.map((item) => (
                <li key={item.text}>
                  <item.icon size={22} />
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* Features Section */}
      <section id="idea" className="section section-soft">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">The solution</span>

              <h2>Everything a library needs, connected.</h2>

              <p>
                ShelfSpace brings library administration, inventory,
                circulation and reader services together in one
                multi-library management platform.
              </p>
            </div>
          </Reveal>

          <div className="card-grid">
            {ideas.map((item, index) => (
              <Reveal key={item.title} delay={index * 120}>
                <div className="card">
                  <div className="card-icon">
                    <item.icon size={26} />
                  </div>

                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Management Workflow */}
      <section id="how" className="section">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">The workflow</span>

              <h2>How ShelfSpace works</h2>

              <p>
                From creating libraries to managing everyday operations,
                ShelfSpace keeps the entire process connected.
              </p>
            </div>
          </Reveal>

          <div className="timeline">
            {steps.map((step, index) => (
              <Reveal key={step.title}>
                <div className="step">
                  <div className="step-number">{index + 1}</div>

                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* User Roles */}
      <section id="roles" className="section section-soft">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">Access and responsibilities</span>

              <h2>One platform, different responsibilities.</h2>

              <p>
                Each role gets access to the tools and information
                relevant to its responsibilities.
              </p>
            </div>
          </Reveal>

          <div className="role-grid">
            {roles.map((role, index) => (
              <Reveal key={role.title} delay={index * 100}>
                <div className="card role-card">
                  <div className="card-icon">
                    <role.icon size={26} />
                  </div>

                  <h3>{role.title}</h3>

                  <ul>
                    {role.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Libraries */}
      <section id="libraries" className="section">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">Library directory</span>

              <h2>Libraries connected through ShelfSpace.</h2>

              <p>
                Explore the libraries that are currently active on
                the ShelfSpace platform.
              </p>
            </div>
          </Reveal>

          {loading && <Loader text="Loading libraries..." />}

          {!loading && error && (
            <div className="state-box error">{error}</div>
          )}

          {!loading && !error && libraries.length === 0 && (
            <div className="state-box">
              No libraries have been added yet. Please check back soon.
            </div>
          )}

          {!loading && !error && libraries.length > 0 && (
            <div className="library-grid">
              {libraries.map((library, index) => (
                <Reveal
                  key={library.library_id}
                  delay={(index % 3) * 100}
                >
                  <div className="card">
                    <span className="badge">{library.library_type}</span>

                    <h3 className="library-name">{library.name}</h3>

                    {library.address && (
                      <div className="library-line">
                        <MapPin size={18} />
                        <span>
                          {library.address.street}, {library.address.city}
                        </span>
                      </div>
                    )}

                    {library.phone && (
                      <div className="library-line">
                        <Phone size={18} />
                        <span>{library.phone}</span>
                      </div>
                    )}

                    <div className="library-code">
                      Code: {library.library_code}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Final CTA */}
      <section className="section final-section">
        <div className="container">
          <Reveal>
            <div className="final-panel">
              <span className="eyebrow">Welcome to ShelfSpace</span>

              <h2>Bring your library operations together.</h2>

              <p>
                Explore a more organized way to manage libraries,
                books and reader services.
              </p>

              <div className="final-buttons">
                <a href="#libraries" className="btn btn-primary btn-pill">
                  Explore Libraries
                </a>

                <Link to="/login" className="btn btn-outline btn-pill">
                  Sign In
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default LandingPage;
