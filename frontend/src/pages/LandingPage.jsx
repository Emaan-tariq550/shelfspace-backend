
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
} from "lucide-react";
import api from "../services/api.js";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import Loader from "../components/Loader.jsx";
import Reveal from "../components/Reveal.jsx";
import "./landing.css";

const painPoints = [
  { icon: ClipboardList, text: "Keeping track of every physical copy and where it sits on the shelf." },
  { icon: Clock, text: "Remembering due dates, renewals and late fines for every reader." },
  { icon: Users, text: "Handling waiting lists fairly when a popular book is taken." },
  { icon: Lock, text: "Giving each reader the right access to the right library." },
];

const ideas = [
  {
    icon: Building2,
    title: "Organized Library Operations",
    text: "Books, copies, loans, reservations and fines live in one place, so librarians spend less time searching and more time helping.",
  },
  {
    icon: Network,
    title: "Connected Readers and Libraries",
    text: "Many libraries share one platform. Each library keeps its own books and its own borrowing rules.",
  },
  {
    icon: Search,
    title: "Smarter Book Management",
    text: "Readers can search by title, author or ISBN, and get book suggestions based on their interests and borrowing history.",
  },
];

const steps = [
  { title: "Discover a library", text: "Find the libraries that are open on ShelfSpace." },
  { title: "Explore available books", text: "Search and filter books by title, author, ISBN or category." },
  { title: "Borrow an available copy", text: "Pick a book and borrow a copy that is on the shelf right now." },
  { title: "Reserve a book when permitted", text: "If every copy is taken, join the waiting line when the library allows reservations." },
  { title: "Track loans and due dates", text: "See what you borrowed, when it is due, and renew it if the rules allow." },
  { title: "Return books and settle fines", text: "Return the book to the librarian. If a fine applies, the payment is recorded and a receipt is available." },
];

const roles = [
  {
    icon: GraduationCap,
    title: "Student",
    points: [
      "Registers with an institutional email",
      "Uses one assigned library",
      "Borrows, reserves and renews books",
      "Chooses interests for recommendations",
    ],
  },
  {
    icon: Users,
    title: "Member",
    points: [
      "Registers with a Gmail address",
      "Can browse all active libraries",
      "Follows each library's own rules",
      "Tracks loans, fines and receipts",
    ],
  },
  {
    icon: BookMarked,
    title: "Librarian",
    points: [
      "Manages books and copies of one library",
      "Issues and returns books",
      "Handles reservations",
      "Records fine payments",
    ],
  },
  {
    icon: ShieldCheck,
    title: "SuperAdmin",
    points: [
      "Creates and manages libraries",
      "Approves librarian applications",
      "Sets library policies and student benefits",
      "Views reports for the whole platform",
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
        setError("We could not load the libraries right now. Please try again later.")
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
              Manage inventory, issue and return books, track fines and administer
              multiple libraries, with reader services built in.
            </p>

            <div className="hero-buttons">
              <a href="#libraries" className="btn btn-gold btn-pill">
                Explore ShelfSpace <ArrowRight size={18} />
              </a>

              <a href="#story" className="btn btn-line-light btn-pill">
                Discover Our Story
              </a>
            </div>
          </div>

          <div className="hero-visual">
            <BookArch />
          </div>
        </div>
      </section>

      <section id="story" className="section">
        <div className="container split">
          <Reveal>
            <BookArch className="arch-light mirror" />
          </Reveal>

          <Reveal delay={150}>
            <span className="eyebrow">The problem</span>
            <h2 className="big-title">A library is more than shelves and books.</h2>

            <p className="lead">
              Behind every shelf there is quiet work. Someone has to know which copy is where,
              who borrowed it, when it is due and who is waiting for it next. When this is done
              in notebooks and separate tools, things are easy to lose.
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

      <section id="idea" className="section section-soft">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">The idea</span>
              <h2>What if everything worked together?</h2>

              <p>
                ShelfSpace is a connected multi-library management platform. It brings the
                daily work of libraries and the needs of readers into one calm place.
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

      <section id="how" className="section">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">The journey</span>
              <h2>How ShelfSpace works</h2>
              <p>Follow a reader's path from finding a library to returning a book.</p>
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

      <section id="roles" className="section section-soft">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">Our people</span>
              <h2>Built for different library roles</h2>
              <p>Every person sees only what their role is allowed to do.</p>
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

      <section id="libraries" className="section">
        <div className="container">
          <Reveal>
            <div className="section-head center">
              <span className="eyebrow">Library discovery</span>
              <h2>Find a library that feels like yours.</h2>
              <p>These are the libraries that are active on ShelfSpace right now.</p>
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
                <Reveal key={library.library_id} delay={(index % 3) * 100}>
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

      <section className="section final-section">
        <div className="container">
          <Reveal>
            <div className="final-panel">
              <span className="eyebrow">The final chapter</span>

              <h2>Your next chapter starts here.</h2>

              <p>
                Discover a more organized way to connect with books and libraries.
              </p>

              <div className="final-buttons">
                <Link to="/register/member" className="btn btn-primary btn-pill">
                  Create an Account
                </Link>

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
