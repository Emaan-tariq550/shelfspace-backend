# ShelfSpace

**Where Every Book Finds Its Reader**

ShelfSpace is a multi-library management system. One platform connects many libraries, their books, and their readers. It has a FastAPI + MongoDB backend written in one Python OOP file, and a React frontend with a story-style landing page and a separate dashboard for each role.

> University project. Developed by "Emaan Tariq".

---

## Table of contents

1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [Project structure](#project-structure)
4. [User roles](#user-roles)
5. [Business rules](#business-rules)
6. [Getting started](#getting-started)
7. [First-time setup (SuperAdmin)](#first-time-setup-superadmin)
8. [Frontend pages](#frontend-pages)
9. [API endpoints](#api-endpoints)
10. [OOP concepts in the backend](#oop-concepts-in-the-backend)
11. [File handling](#file-handling)
12. [Testing checklist](#testing-checklist)
13. [Security notes](#security-notes)
14. [Known limitations](#known-limitations)

---

## Features

- **Multi-library platform.** Each library has its own books, copies, policy, librarians and readers.
- **Four roles** (Student, Member, Librarian, SuperAdmin) with permissions enforced in the backend.
- **Books and copies.** The same ISBN can exist in different libraries. Every physical copy is tracked separately. Books are archived, never deleted.
- **Loans.** Borrow, return and renew. Due dates and limits come from each library's saved policy.
- **Reservations** with a first-in-first-out queue.
- **Fines and payments.** Fines are created automatically for overdue returns. A librarian records manual payments (partial payments allowed).
- **Receipts.** The backend builds a printable HTML receipt. The frontend opens it unchanged in a new tab.
- **Library policies and student benefits** are stored in MongoDB and set by the SuperAdmin.
- **Recommendations.** Books are scored from the reader's interests, loan history, popularity and availability. The weights are set by the SuperAdmin.
- **Reports.** Popular books, overdue books, borrowing trends, library summary and platform summary, with CSV export.
- **Activity log.** Important actions are written to a text file and shown in the dashboard.
- **Responsive UI** with a light and a dark theme that is saved between visits.

---

## Technology stack

| Part | Technology |
|---|---|
| Backend | Python, FastAPI |
| Database | MongoDB (PyMongo) |
| Authentication | JWT (PyJWT), passwords hashed with bcrypt |
| Frontend | React, JavaScript, Vite |
| Frontend libraries | React Router DOM, Axios, Lucide React |
| Styling | Plain CSS with CSS variables (no Tailwind) |

The backend is **one file**: `backend/main.py`.

---

## Project structure

```
ShelfSpace/
├── .env                    # backend settings (never upload to GitHub)
├── .gitignore
├── README.md
├── venv/                   # Python virtual environment
├── logs/                   # created automatically (activity log file)
├── reports/                # created automatically (exported CSV files)
├── backend/
│   └── main.py             # the whole backend
└── frontend/
    ├── .env                # frontend settings
    ├── index.html
    ├── package.json
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── *.css           # index, auth, dashboard, books, loans, fines, admin, profile, insights, polish
        ├── components/     # shared parts: Alert, Loader, Modal, DataTable, StatCard, StatusBadge, ...
        ├── context/        # AuthContext, ThemeContext
        ├── layouts/        # DashboardLayout
        ├── pages/          # landing page, login, registration pages
        │   └── dashboard/  # all dashboard pages
        ├── services/       # one Axios instance and the API calls
        └── utils/          # navigation, money/date formatting, CSV helpers
```

---

## User roles

| Role | Library access | What they can do |
|---|---|---|
| **Student** | One assigned library (educational) | Explore books, borrow, reserve, renew, view fines, payments and receipts, read library rules, choose book interests, see recommendations, use student benefits |
| **Member** | All active libraries | Same as a Student, across every active library, but without student benefits |
| **Librarian** | One assigned library (after approval) | Manage books and copies, issue and return books, renew loans, manage reservations, view fines, record payments, view the library policy, reports and activity log of their library |
| **SuperAdmin** | Whole platform | Create and manage libraries, manage users, approve or reject librarians and assign them to a library, set library policies, student benefits and recommendation settings, view platform reports and the full activity log |

The backend checks the role and the library on every request. The frontend only hides what a role cannot use.

---

## Business rules

- **Students** register with an institutional `.edu.pk` email and choose an active educational library.
- **Members** register with a `@gmail.com` email.
- **Librarians** apply, stay `pending` until the SuperAdmin approves them, and then get exactly one library assigned.
- A deactivated user cannot log in. Logging out invalidates old tokens.
- **A policy must exist** for a library before anyone can borrow from it. It sets maximum books, borrowing days, fine per day, reservation and renewal rules, and whether unpaid fines block new loans.
- **Fines** are counted in full late days and use the policy of that library.
- **Reservations** follow a first-in-first-out queue. A book with a free copy must be borrowed, not reserved. A user can hold one active reservation per book.
- **Payments** can be partial but never more than the outstanding amount. Only the librarian of that library can record a payment.
- **Student benefits** (extra renewals, reservation benefit, free renewal) apply only when the SuperAdmin has turned them on.
- **Archived books** cannot be borrowed or reserved, but their history is kept.
- ShelfSpace has **no online payment gateway**. Payments are recorded manually after cash or another method is received.

---

## Getting started

### Requirements

- Python 3.9 or newer
- Node.js (current LTS) and npm
- MongoDB running locally or in the cloud

### 1. Get the code

```powershell
git clone <repository-url>
cd ShelfSpace
```

### 2. Backend

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install fastapi uvicorn pymongo bcrypt pyjwt python-dotenv
```

Create a `.env` file in the project root (next to the `backend` folder):

```env
MONGO_URI=mongoDB string
DB_NAME=shelfspace
JWT_SECRET=put-a-long-random-secret-here
JWT_EXPIRE_MINUTES=60
FRONTEND_ORIGIN=http://localhost:5173
PASSWORD_MIN_LENGTH=8
CURRENCY_LABEL=PKR
LOG_FILE_PATH=logs/activity.log
REPORT_FOLDER=reports
SUPERADMIN_SETUP_KEY=put-another-long-random-key-here
```

Rules for the `.env` file: no spaces around `=`, no quotes around values, and never upload it to GitHub.

| Variable | Meaning |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `DB_NAME` | Database name |
| `JWT_SECRET` | Secret used to sign login tokens |
| `JWT_EXPIRE_MINUTES` | How long a login stays valid |
| `FRONTEND_ORIGIN` | The only address allowed by CORS |
| `PASSWORD_MIN_LENGTH` | Minimum password length (the maximum is 72 bytes, a bcrypt limit) |
| `CURRENCY_LABEL` | Text shown in receipts, for example `PKR` |
| `LOG_FILE_PATH` | Where the activity log is written |
| `REPORT_FOLDER` | Where exported CSV files are saved |
| `SUPERADMIN_SETUP_KEY` | Key for the one-time SuperAdmin setup (optional, see below) |

The backend refuses to start if a required value is missing, and it names the missing variable.

Start the backend from the project root:

```powershell
python -m uvicorn backend.main:app --reload
```

Open `http://localhost:8000/docs` to see the interactive API page.

### 3. Frontend

```powershell
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
VITE_CURRENCY_LABEL=PKR
VITE_MANUAL_COPY_STATUSES=available,damaged,lost,maintenance
```

`VITE_CURRENCY_LABEL` should match the backend `CURRENCY_LABEL`.

```powershell
npm run dev
```

Open `http://localhost:5173`. The first page is the public landing page.

Other commands:

```powershell
npm run lint      # code check
npm run build     # production build
npm run preview   # open the built site (usually http://localhost:4173)
```

> The backend allows only one origin (`FRONTEND_ORIGIN`). To test `npm run preview` on port 4173, change `FRONTEND_ORIGIN` temporarily and restart the backend.

---

## First-time setup (SuperAdmin)

A SuperAdmin cannot be created from the website. Use the one-time setup route. It works only while `SUPERADMIN_SETUP_KEY` is set and **no SuperAdmin exists yet**.

1. Start MongoDB and the backend.
2. Run this in PowerShell (use your own values):

```powershell
$body = @{
  setup_key = "your-setup-key-from-.env"
  name      = "Super Admin"
  email     = "admin@example.com"
  password  = "a-strong-password"
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri http://localhost:8000/auth/setup-superadmin -ContentType "application/json" -Body $body
```

3. Log in on the website at `/login`.

Then prepare a fresh system in this order:

1. **Libraries:** create a library (an educational one if you want Students to join it).
2. **Librarians:** a librarian applies through the public form, the SuperAdmin approves, then assigns the library.
3. **Library Policies:** save a policy for the library. Without it nobody can borrow.
4. **Student Benefits** (optional) and **Recommendation Settings** (needed before readers can see recommendations).
5. **Librarian:** add books and copies.
6. **Readers:** Students and Members register, borrow, reserve and so on.

If setup fails:

| Message | Cause |
|---|---|
| `Unable to connect to the remote server` | The backend is not running |
| `SuperAdmin setup is disabled` | `SUPERADMIN_SETUP_KEY` is empty, or the backend was not restarted |
| `Invalid setup key` | The key does not match the `.env` value |
| `A SuperAdmin already exists` | Setup was already done, just log in |

After setup, change the key in `.env` to a new value.

---

## Frontend pages

**Public**
- Landing page with seven story sections: hero, the problem, the idea, the journey, the four roles, library discovery (live data from the backend) and the final call to action
- Login, Student registration, Member registration, Librarian application

**Student and Member**
- Overview, Explore Books and book details, My Loans, My Reservations, Recommended, My Fines, Payment History (with receipts), Library Rules, Profile (with book interests)

**Librarian**
- Overview, Manage Books (add, edit, archive, copies, copy status, reservation queue), Issue Books, Manage Loans, Manage Reservations, Manage Fines, Record Payments (with receipts), Library Policy (read only), Reports, Activity Log, Profile

**SuperAdmin**
- Overview, Libraries, Users, Librarians (approve, reject, assign), Library Policies, Student Benefits, Recommendation Settings, Reports, Activity Log, Profile

Every page has loading, error and empty states. Important actions ask for confirmation.

---

## API endpoints

Interactive documentation: `http://localhost:8000/docs`. All routes except the public ones and `/auth/*` need the header `Authorization: Bearer <token>`.

| Area | Method and route |
|---|---|
| Public | `GET /public/libraries` |
| Authentication | `POST /auth/setup-superadmin`, `POST /auth/register/student`, `POST /auth/register/member`, `POST /auth/apply/librarian`, `POST /auth/login`, `POST /auth/logout` |
| Profile | `GET /users/me`, `PUT /users/me`, `GET /categories`, `GET /users/me/interests`, `PUT /users/me/interests` |
| Users (SuperAdmin) | `GET /users`, `PATCH /users/{user_id}/status` |
| Libraries | `POST /libraries`, `GET /libraries`, `GET /libraries/{id}`, `PUT /libraries/{id}`, `POST /libraries/{id}/activate`, `POST /libraries/{id}/deactivate` |
| Librarians (SuperAdmin) | `GET /librarians`, `GET /librarians/pending`, `POST /librarians/{id}/approve`, `POST /librarians/{id}/reject`, `PUT /librarians/{id}/assignment` |
| Policy and settings | `GET/PUT /libraries/{id}/policy`, `GET/PUT /student-benefits`, `GET/PUT /recommendation-settings` |
| Books | `POST /books`, `GET /books`, `GET /books/{id}`, `PUT /books/{id}`, `POST /books/{id}/archive`, `GET /books/{id}/queue` |
| Copies | `POST /books/{id}/copies`, `GET /books/{id}/copies`, `PATCH /copies/{id}/status` |
| Loans | `POST /loans`, `GET /loans`, `GET /loans/overdue`, `GET /loans/{id}`, `POST /loans/{id}/return`, `POST /loans/{id}/renew` |
| Reservations | `POST /reservations`, `GET /reservations`, `POST /reservations/{id}/cancel` |
| Fines | `GET /fines`, `GET /fines/{id}`, `POST /fines/{id}/payments` |
| Payments | `GET /payments`, `GET /payments/{id}`, `GET /payments/{id}/receipt` (HTML) |
| Recommendations | `GET /recommendations` |
| Reports | `GET /reports/popular-books`, `/reports/overdue-books`, `/reports/borrowing-trends`, `/reports/library-summary`, `/reports/platform-summary`, `POST /reports/export`, `GET /reports/files`, `GET /reports/files/{id}` |
| Activity log | `GET /logs` |

Responses are JSON like `{ "message": "...", "data": ... }`. Errors are `{ "message": "..." }` with the right status code (400, 401, 403, 404, 409, 422, 500 or 503).

---

## OOP concepts in the backend

| Concept | Where it is used |
|---|---|
| **Abstraction** | `User` is an abstract class. `get_role()` and `get_accessible_libraries()` are abstract methods |
| **Inheritance** | `Student`, `Member`, `Librarian` and `SuperAdmin` extend `User` |
| **Polymorphism and overriding** | `get_accessible_libraries()` gives a different answer for each role. `can_manage_library()` and `check_account_status()` are overridden in the children |
| **Encapsulation** | Private attributes (`__name`) with getters and setters. The password hash has no getter |
| **Composition** | `Library` creates its own `Address`. `Book` creates its own `BookCopy` objects |
| **Aggregation** | `Library` keeps references to librarians and books that exist on their own |
| **Association** | `Student` and `Librarian` point to a library. `Loan`, `Reservation`, `Fine` and `Payment` link users, books and libraries |
| **Exception handling** | One `AppError` class, plus global handlers for validation, database and unknown errors |
| **Decorator** | `@handle_file_errors` wraps the file functions |
| **Searching and sorting** | Regex book search, list search for interests, and a hand-written insertion sort for rankings |
| **Lists, dictionaries, sets** | Counting loans per book, removing repeated interests and barcodes, collecting queues |

Main classes: `Address`, `Library`, `User` (and its four children), `Book`, `BookCopy`, `LibraryPolicy`, `StudentBenefits`, `Loan`, `Reservation`, `Fine`, `Payment`, `Receipt`, `RecommendationEngine`, `Report`, `ActivityLogger`, `AppError`.

### Data consistency

- A copy is taken with one database command that checks "available" and sets "borrowed", so two users cannot get the same copy.
- If saving a loan fails, the copy status is restored.
- A return that fails halfway is undone.
- Fine updates use the old paid amount as a check, so two clicks cannot record a double payment.
- Unique indexes block duplicate emails, ISBNs per library, barcodes, receipts and active reservations.

---

## File handling

- **Activity log:** `ActivityLogger` writes one line per action to `LOG_FILE_PATH`.
  Format: `time | library | user | ACTION | details`. It stores no passwords or tokens, and a Librarian can read only the lines of their own library.
- **CSV export:** `Report.export_to_csv()` writes real report rows into `REPORT_FOLDER` with Python's `csv` module. Values that start with `=`, `+`, `-` or `@` get a leading `'` so Excel cannot run them as formulas. A record of each file is saved in MongoDB.
- **CSV reading:** `Report.read_csv()` reads a saved file back. The website shows it in a table and offers a CSV download.

---

## Testing checklist

**Setup**
- [ ] Backend starts and connects to MongoDB
- [ ] SuperAdmin setup works once and then returns 403
- [ ] Data is still there after restarting the backend

**SuperAdmin**
- [ ] Create a library (empty form shows field errors)
- [ ] Approve a librarian and assign the library
- [ ] Save a library policy, student benefits and recommendation settings
- [ ] Deactivate a user: login is blocked, then activate again

**Librarian**
- [ ] Add a book and two copies, edit it, archive another book
- [ ] Issue, renew and return a book
- [ ] Return an overdue book to create a fine, then record a partial and a full payment
- [ ] Open and print a receipt
- [ ] The Library Policy page has no edit form

**Student and Member**
- [ ] Explore, borrow, reserve when all copies are out, cancel the reservation
- [ ] My Fines and Payment History show only their own records
- [ ] Save interests, reload, and check that they stay
- [ ] Recommended shows books (after the SuperAdmin saved the settings)
- [ ] A Student cannot see other libraries

**Reports and log**
- [ ] Every report tab loads, CSV export works, and an exported file can be opened and downloaded
- [ ] The Activity Log shows the actions above

**Errors and layout**
- [ ] With the backend stopped, pages show "Cannot reach the server" instead of a blank screen
- [ ] A wrong token sends you back to login
- [ ] A Student opening `/librarian/loans` is sent back to the Student overview
- [ ] No page scrolls sideways at 360, 768 and 1280 px wide
- [ ] The theme stays after login and after a refresh
- [ ] Tab key shows a clear focus ring, and Escape closes popups

---

## Security notes

- Passwords are hashed with bcrypt and never stored or logged in plain text.
- Login tokens are JWTs with an expiry, and logout invalidates earlier tokens.
- Roles and library access are checked in the backend for every request. The library id from the browser is not trusted for a Librarian.
- Secrets live in `.env`. Add it to `.gitignore`:

```
.env
venv/
node_modules/
logs/
reports/
```

- If a key or password was ever pasted into a chat or committed, change it.
- Change the SuperAdmin password to a strong one before showing or deploying the project.

---

## Known limitations

- Payments are manual only. There is no JazzCash, EasyPaisa or other gateway.
- No book cover images. Books show a designed placeholder.
- No password reset, email notifications or two-factor login.
- CORS allows one frontend address.
- Log times are in UTC.
- Recommendations use a simple weighted score, not machine learning.
- The dashboard sidebar has a mobile drawer but no desktop collapse button.
- `npm run lint` shows 8 harmless warnings (fast-refresh export notes, unused catch variables and two React style hints). The build has no errors.
- No automated tests yet. Testing is done with the checklist above.

---

## License

Academic project. Add a license here if you publish it.