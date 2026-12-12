# ShelfSpace - Where Every Book Finds Its Reader

import os
import re
import csv
import hmac
import html
import functools
from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import FastAPI, Depends, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, HTMLResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from pymongo import MongoClient, ASCENDING, ReturnDocument
from pymongo.errors import PyMongoError, DuplicateKeyError

# 1. SYSTEM CONSTANTS 


ROLE_SUPERADMIN = "SuperAdmin"
ROLE_LIBRARIAN = "Librarian"
ROLE_STUDENT = "Student"
ROLE_MEMBER = "Member"
ALL_ROLES = [ROLE_SUPERADMIN, ROLE_LIBRARIAN, ROLE_STUDENT, ROLE_MEMBER]

STATUS_ACTIVE = "active"
STATUS_INACTIVE = "inactive"
STATUS_PENDING = "pending"
STATUS_REJECTED = "rejected"
ALL_STATUSES = [STATUS_ACTIVE, STATUS_INACTIVE, STATUS_PENDING, STATUS_REJECTED]

LIBRARY_TYPE_EDUCATIONAL = "educational"
LIBRARY_TYPE_PUBLIC = "public"
ALL_LIBRARY_TYPES = [LIBRARY_TYPE_EDUCATIONAL, LIBRARY_TYPE_PUBLIC]

BOOK_ACTIVE = "active"
BOOK_ARCHIVED = "archived"

COPY_AVAILABLE = "available"
COPY_BORROWED = "borrowed"
# A librarian may set only these statuses by hand
MANUAL_COPY_STATUSES = ["available", "damaged", "lost", "maintenance"]

LOAN_BORROWED = "borrowed"
LOAN_RETURNED = "returned"

RES_ACTIVE = "active"
RES_FULFILLED = "fulfilled"
RES_CANCELLED = "cancelled"

FINE_UNPAID = "unpaid"
FINE_PARTIAL = "partial"
FINE_PAID = "paid"

PAYMENT_COMPLETED = "completed"

REPORT_POPULAR = "popular_books"
REPORT_OVERDUE = "overdue_books"
REPORT_TRENDS = "borrowing_trends"
REPORT_LIBRARY = "library_summary"
REPORT_PLATFORM = "platform_summary"
ALL_REPORT_TYPES = [REPORT_POPULAR, REPORT_OVERDUE, REPORT_TRENDS, REPORT_LIBRARY, REPORT_PLATFORM]

STUDENT_EMAIL_ENDING = ".edu.pk"
MEMBER_EMAIL_ENDING = "@gmail.com"

# These two settings are saved as ONE document each for the whole platform.
BENEFIT_DOC_ID = "PLATFORM"
WEIGHTS_DOC_ID = "RECOMMENDATION_WEIGHTS"

PREFIX_USER = "USR"
PREFIX_MEMBER = "MEM"
PREFIX_ADMIN = "ADM"
PREFIX_LIBRARY = "LIB"
PREFIX_BOOK = "BOK"
PREFIX_COPY = "CPY"
PREFIX_LOAN = "LON"
PREFIX_RESERVATION = "RES"
PREFIX_FINE = "FIN"
PREFIX_PAYMENT = "PAY"
PREFIX_RECEIPT = "RCP"
PREFIX_POLICY = "POL"
PREFIX_REPORT = "REP"

JWT_ALGORITHM = "HS256"

# 2. ONE SIMPLE ERROR CLASS (exception handling)

class AppError(Exception):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code

# 3. SETTINGS (all values come from the .env file)

load_dotenv()


def read_setting(name):
    value = os.getenv(name)
    if value is None or value.strip() == "":
        raise RuntimeError("Missing required environment variable: " + name)
    return value.strip()


def read_number_setting(name):
    text = read_setting(name)
    try:
        return int(text)
    except ValueError:
        raise RuntimeError(name + " must be a whole number")


MONGO_URI = read_setting("MONGO_URI")
DB_NAME = read_setting("DB_NAME")
JWT_SECRET = read_setting("JWT_SECRET")
JWT_EXPIRE_MINUTES = read_number_setting("JWT_EXPIRE_MINUTES")
FRONTEND_ORIGIN = read_setting("FRONTEND_ORIGIN")

# CORS compares the browser's Origin header exactly. Remove trailing slashes
# and allow a comma-separated list so Vercel preview and local URLs can work.
FRONTEND_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in FRONTEND_ORIGIN.split(",")
    if origin.strip()
]
FRONTEND_ORIGINS.extend([
    "https://shelfspace-frontend-jnsz-n1lp3gf9d-emaan-tariq550s-projects.vercel.app",
    "https://shelfspace-frontend-jnsz.vercel.app",
    "http://localhost:5173",
    "http://localhost:4173",
])
FRONTEND_ORIGINS = list(dict.fromkeys(FRONTEND_ORIGINS))
PASSWORD_MIN_LENGTH = read_number_setting("PASSWORD_MIN_LENGTH")
CURRENCY_LABEL = read_setting("CURRENCY_LABEL")
LOG_FILE_PATH = read_setting("LOG_FILE_PATH")         
REPORT_FOLDER = read_setting("REPORT_FOLDER")          
SETUP_KEY = os.getenv("SUPERADMIN_SETUP_KEY")          

# Make sure the log folder and the report folder exist.
if os.getenv("VERCEL"):
    LOG_FILE_PATH = "/tmp/shelfspace/logs/app.log"
    REPORT_FOLDER = "/tmp/shelfspace/reports"

else:
    LOG_FILE_PATH = "logs/app.log"
    REPORT_FOLDER = "reports"

os.makedirs(os.path.dirname(LOG_FILE_PATH), exist_ok=True)
os.makedirs(REPORT_FOLDER, exist_ok=True)

# 4. MONGODB CONNECTION, COLLECTIONS AND INDEXES

try:
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000, tz_aware=True)
    client.admin.command("ping")
except PyMongoError:
    raise RuntimeError("Could not connect to MongoDB. Check MONGO_URI and make sure MongoDB is running.")

db = client[DB_NAME]

collection_names = ["users", "libraries", "books", "book_copies", "loans",
                    "reservations", "fines", "payments", "library_policies",
                    "student_benefits", "user_preferences", "reports", "counters"]
old_names = db.list_collection_names()
for collection_name in collection_names:
    if collection_name not in old_names:
        db.create_collection(collection_name)

users_col = db["users"]
libraries_col = db["libraries"]
books_col = db["books"]
book_copies_col = db["book_copies"]
loans_col = db["loans"]
reservations_col = db["reservations"]
fines_col = db["fines"]
payments_col = db["payments"]
library_policies_col = db["library_policies"]
student_benefits_col = db["student_benefits"]
user_preferences_col = db["user_preferences"]
reports_col = db["reports"]
counters_col = db["counters"]

# Unique indexes stop duplicate records.
users_col.create_index("user_id", unique=True)
users_col.create_index("email", unique=True)
libraries_col.create_index("library_id", unique=True)
libraries_col.create_index("name", unique=True)
libraries_col.create_index("library_code", unique=True)
books_col.create_index("book_id", unique=True)
# Same ISBN is allowed in different libraries, but not twice in one library.
books_col.create_index([("library_id", ASCENDING), ("isbn", ASCENDING)], unique=True)
book_copies_col.create_index("copy_id", unique=True)
book_copies_col.create_index("book_id")
book_copies_col.create_index([("library_id", ASCENDING), ("barcode", ASCENDING)], unique=True)
loans_col.create_index("loan_id", unique=True)
loans_col.create_index("user_id")
reservations_col.create_index("reservation_id", unique=True)
# One user can have only ONE active reservation for the same book.
reservations_col.create_index([("user_id", ASCENDING), ("book_id", ASCENDING)],
                              unique=True, partialFilterExpression={"status": RES_ACTIVE})
fines_col.create_index("fine_id", unique=True)
fines_col.create_index("loan_id", unique=True)       # one fine for one loan
payments_col.create_index("payment_id", unique=True)
payments_col.create_index("receipt_number", unique=True)
library_policies_col.create_index("library_id", unique=True)
student_benefits_col.create_index("benefit_id", unique=True)
user_preferences_col.create_index("user_id", unique=True)
reports_col.create_index("report_id", unique=True)


def get_next_id(prefix):
    # A counter saved in MongoDB gives unique IDs like USR-00001
    result = counters_col.find_one_and_update(
        {"_id": prefix},
        {"$inc": {"value": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER
    )
    return prefix + "-" + str(result["value"]).zfill(5)

# 5. SIMPLE HELPER FUNCTIONS

def now_time():
    return datetime.now(timezone.utc)


def date_text(value):
    if value is None:
        return None
    return value.isoformat()


def clean_text(value, field_name):
    if value is None or str(value).strip() == "":
        raise AppError(field_name + " is required", 400)
    return str(value).strip()


def clean_phone(phone):
    if phone is None:
        return ""
    phone = phone.strip()
    allowed = "0123456789+- "
    for letter in phone:
        if letter not in allowed:
            raise AppError("Phone can contain only digits, +, - and spaces", 400)
    if phone != "" and len(phone) < 7:
        raise AppError("Phone number is too short", 400)
    return phone


def check_email(email):
    email = clean_text(email, "Email").lower()
    if " " in email or email.count("@") != 1:
        raise AppError("Email format is not valid", 400)
    name_part, domain_part = email.split("@")
    if name_part == "" or "." not in domain_part:
        raise AppError("Email format is not valid", 400)
    return email


def clean_isbn(isbn):
    isbn = clean_text(isbn, "ISBN").replace("-", "").replace(" ", "").upper()
    if len(isbn) != 10 and len(isbn) != 13:
        raise AppError("ISBN must have 10 or 13 characters", 400)
    return isbn


def check_whole_number(value, field_name, minimum):
    if value is None or value < minimum:
        raise AppError(field_name + " must be at least " + str(minimum), 400)
    return value


def check_money(value, field_name):
    # "not (value > 0)" also stops NaN
    if value is None or not (value > 0):
        raise AppError(field_name + " must be greater than zero", 400)
    return round(value, 2)


def make_password_hash(password):
    if password is None or len(password) < PASSWORD_MIN_LENGTH:
        raise AppError("Password must be at least " + str(PASSWORD_MIN_LENGTH) + " characters", 400)
    if len(password.encode("utf-8")) > 72:
        raise AppError("Password is too long (bcrypt allows 72 bytes)", 400)
    hashed = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt())
    return hashed.decode("utf-8")


def password_matches(password, password_hash):
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_token(user):
    expire_time = now_time() + timedelta(minutes=JWT_EXPIRE_MINUTES)
    payload = {
        "sub": user.get_user_id(),
        "role": user.get_role(),
        "ver": user.get_token_version(),
        "exp": expire_time
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def read_token(token):
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise AppError("Your session has expired. Please log in again.", 401)
    except jwt.InvalidTokenError:
        raise AppError("Invalid token. Please log in again.", 401)


def find_doc(collection, field, value, what):
    # Finds one record or gives a "not found" error.
    doc = collection.find_one({field: value})
    if doc is None:
        raise AppError(what + " not found", 404)
    return doc


def handle_file_errors(function):
    # DECORATOR: a function that wraps another function.
    # If the wrapped file work fails, we give a clean error message
    # (and do not show the real server path to the user).
    @functools.wraps(function)
    def wrapper(*args, **kwargs):
        try:
            return function(*args, **kwargs)
        except OSError:
            raise AppError("A file problem happened on the server", 500)
    return wrapper


def sort_high_to_low(items, key_name):
    # Simple INSERTION SORT written by hand.
    # Each item is placed before the first smaller item. Biggest value comes first.
    sorted_items = []
    for item in items:
        position = 0
        while position < len(sorted_items) and sorted_items[position][key_name] >= item[key_name]:
            position = position + 1
        sorted_items.insert(position, item)
    return sorted_items


def safe_csv_value(value):
    # Stops "formula injection": Excel runs text that starts with = + - or @
    if isinstance(value, str) and value != "" and value[0] in "=+-@":
        return "'" + value
    return value

# 6. ACTIVITY LOGGER (file handling)

class ActivityLogger:
    # Writes important activities into a text file and reads them back.
    # One line looks like:  time | library_id | user_id | ACTION | details
    def __init__(self, file_name):
        self.__file_name = file_name

    def clean_part(self, text):
        # A line must stay one line, and "|" is our separator.
        return str(text).replace("|", "/").replace("\n", " ").replace("\r", " ")

    @handle_file_errors
    def write_log(self, user_id, library_id, action, details=""):
        time_text = now_time().strftime("%Y-%m-%d %H:%M:%S")
        line = (time_text + " | " + self.clean_part(library_id) + " | " + self.clean_part(user_id)
                + " | " + self.clean_part(action) + " | " + self.clean_part(details))
        with open(self.__file_name, "a", encoding="utf-8") as file:
            file.write(line + "\n")

    @handle_file_errors
    def read_logs(self, library_id=None, max_lines=100):
        # If library_id is given, only the lines of that library are returned.
        if not os.path.exists(self.__file_name):
            return []
        with open(self.__file_name, "r", encoding="utf-8") as file:
            text = file.read()

        found = []
        for line in text.split("\n"):
            if line.strip() == "":
                continue
            if library_id is not None:
                parts = line.split(" | ")
                if len(parts) < 3 or parts[1] != library_id:
                    continue
            found.append(line)
        return found[-max_lines:]


activity_logger = ActivityLogger(LOG_FILE_PATH)


def log_activity(user_id, library_id, action, details=""):
    # A logging problem must never stop the real work, so we ignore its error.
    try:
        activity_logger.write_log(user_id, library_id, action, details)
    except AppError:
        pass


def library_of_user(user):
    # Gives the library id of a Student or Librarian, otherwise "-"
    if user.get_role() == ROLE_STUDENT or user.get_role() == ROLE_LIBRARIAN:
        if user.get_library_id() is not None:
            return user.get_library_id()
    return "-"

# 7. OOP CLASSES - LIBRARY, ADDRESS AND USERS

class Address:
    # COMPOSITION: a Library creates its own Address. The Address has no life without it.
    def __init__(self, street, city):
        self.street = clean_text(street, "Street")
        self.city = clean_text(city, "City")

    def to_dict(self):
        return {"street": self.street, "city": self.city}


class Library:
    def __init__(self, library_id, library_code, name, library_type, street, city, phone, status):
        # ENCAPSULATION: private attributes (start with __)
        self.__library_id = library_id
        self.__library_code = clean_text(library_code, "Library code").upper()
        self.__name = clean_text(name, "Library name")
        self.__library_type = self.check_type(library_type)
        self.__address = Address(street, city)        # COMPOSITION
        self.__phone = clean_phone(phone)
        self.__status = status
        self.__librarians = []                        # AGGREGATION
        self.__books = []                             # AGGREGATION

    def check_type(self, library_type):
        library_type = clean_text(library_type, "Library type").lower()
        if library_type not in ALL_LIBRARY_TYPES:
            raise AppError("Library type must be one of: " + ", ".join(ALL_LIBRARY_TYPES), 400)
        return library_type

    def get_library_id(self):
        return self.__library_id

    def get_library_type(self):
        return self.__library_type

    def get_status(self):
        return self.__status

    def is_active(self):
        return self.__status == STATUS_ACTIVE

    def activate(self):
        self.__status = STATUS_ACTIVE

    def deactivate(self):
        self.__status = STATUS_INACTIVE

    # "OVERLOADING" in Python = optional argument. If phone is not given, the old phone stays.
    def update_details(self, name, library_type, street, city, phone=None):
        self.__name = clean_text(name, "Library name")
        self.__library_type = self.check_type(library_type)
        self.__address = Address(street, city)
        if phone is not None:
            self.__phone = clean_phone(phone)

    def add_librarian(self, librarian):
        # AGGREGATION: the Librarian exists on its own. The Library only keeps a reference.
        self.__librarians.append(librarian)

    def add_book(self, book):
        # AGGREGATION: the Book exists on its own. The Library only keeps a reference.
        self.__books.append(book)

    def to_document(self):
        return {
            "library_id": self.__library_id,
            "library_code": self.__library_code,
            "name": self.__name,
            "library_type": self.__library_type,
            "address": self.__address.to_dict(),
            "phone": self.__phone,
            "status": self.__status
        }

    # Optional arguments again (show_librarians=False, show_books=False)
    def to_dict(self, show_librarians=False, show_books=False):
        data = self.to_document()
        if show_librarians:
            librarian_list = []
            for librarian in self.__librarians:
                librarian_list.append(librarian.to_dict())
            data["librarians"] = librarian_list
        if show_books:
            book_list = []
            for book in self.__books:
                book_list.append(book.to_dict())
            data["books"] = book_list
        return data

    def save_new(self):
        try:
            libraries_col.insert_one(self.to_document())
        except DuplicateKeyError:
            raise AppError("A library with this name or code already exists", 409)

    def save_changes(self):
        try:
            libraries_col.update_one({"library_id": self.__library_id}, {"$set": self.to_document()})
        except DuplicateKeyError:
            raise AppError("A library with this name already exists", 409)


class User(ABC):
    # ABSTRACTION: User is abstract. You cannot write User() directly.
    # Every child class MUST write get_role() and get_accessible_libraries().
    def __init__(self, user_id, name, email, phone, password_hash, status, token_version):
        self.__user_id = user_id
        self.__name = name
        self.__email = email
        self.__phone = phone
        self.__password_hash = password_hash     # secret: no getter on purpose
        self.__status = status
        self.__token_version = token_version

    # ----- getters and setters (ENCAPSULATION) -----
    def get_user_id(self):
        return self.__user_id

    def get_name(self):
        return self.__name

    def get_email(self):
        return self.__email

    def get_phone(self):
        return self.__phone

    def get_status(self):
        return self.__status

    def set_status(self, new_status):
        if new_status not in ALL_STATUSES:
            raise AppError("Invalid status", 400)
        self.__status = new_status

    def get_token_version(self):
        return self.__token_version

    # ----- abstract methods -----
    @abstractmethod
    def get_role(self):
        pass

    @abstractmethod
    def get_accessible_libraries(self):
        pass

    # ----- normal methods -----
    def can_manage_library(self, library_id):
        # Students and Members cannot manage. Librarian and SuperAdmin OVERRIDE this.
        return False

    def can_access_library(self, library_id):
        for library in self.get_accessible_libraries():
            if library.get_library_id() == library_id:
                return True
        return False

    def check_password(self, plain_password):
        return password_matches(plain_password, self.__password_hash)

    def check_account_status(self):
        # Librarian OVERRIDES this to add pending/rejected checks.
        if self.__status == STATUS_INACTIVE:
            raise AppError("Your account is deactivated. Please contact the administrator.", 403)

    def login(self, plain_password):
        if not self.check_password(plain_password):
            raise AppError("Incorrect email or password", 401)
        self.check_account_status()
        return True

    def logout(self):
        # Old tokens carry the old number, so they stop working.
        self.__token_version = self.__token_version + 1

    # Optional argument (new_phone=None)
    def update_profile(self, new_name, new_phone=None):
        self.__name = clean_text(new_name, "Name")
        if new_phone is not None:
            self.__phone = clean_phone(new_phone)

    def to_dict(self):
        # Safe data for API answers (no password hash)
        return {
            "user_id": self.__user_id,
            "name": self.__name,
            "email": self.__email,
            "phone": self.__phone,
            "role": self.get_role(),
            "status": self.__status
        }

    def to_document(self):
        data = self.to_dict()
        data["password_hash"] = self.__password_hash
        data["token_version"] = self.__token_version
        return data

    def save_new(self):
        try:
            users_col.insert_one(self.to_document())
        except DuplicateKeyError:
            raise AppError("This email is already registered", 409)

    def save_changes(self):
        users_col.update_one({"user_id": self.__user_id}, {"$set": self.to_document()})


class Student(User):
    # INHERITANCE: a Student is a User with ONE assigned library.
    def __init__(self, user_id, name, email, phone, password_hash, status, token_version,
                 library_id, roll_number, institution_name):
        super().__init__(user_id, name, email, phone, password_hash, status, token_version)
        self.__library_id = library_id          # ASSOCIATION: Student -> Library
        self.__roll_number = roll_number
        self.__institution_name = institution_name

    def get_library_id(self):
        return self.__library_id

    # METHOD OVERRIDING + POLYMORPHISM
    def get_role(self):
        return ROLE_STUDENT

    def get_accessible_libraries(self):
        libraries = []
        doc = libraries_col.find_one({"library_id": self.__library_id, "status": STATUS_ACTIVE})
        if doc is not None:
            libraries.append(make_library(doc))
        return libraries

    def to_dict(self):
        data = super().to_dict()
        data["library_id"] = self.__library_id
        data["roll_number"] = self.__roll_number
        data["institution_name"] = self.__institution_name
        return data


class Member(User):
    # INHERITANCE: a Member can use ALL active libraries.
    def __init__(self, user_id, name, email, phone, password_hash, status, token_version, member_id):
        super().__init__(user_id, name, email, phone, password_hash, status, token_version)
        self.__member_id = member_id

    def get_role(self):
        return ROLE_MEMBER

    def get_accessible_libraries(self):
        libraries = []
        for doc in libraries_col.find({"status": STATUS_ACTIVE}).sort("name", ASCENDING):
            libraries.append(make_library(doc))
        return libraries

    def to_dict(self):
        data = super().to_dict()
        data["member_id"] = self.__member_id
        return data


class Librarian(User):
    # INHERITANCE: a Librarian has ONE library and needs approval first.

    def __init__(self, user_id, name, email, phone, password_hash, status, token_version,
                 library_id, employee_id, requested_library_id=None):
        super().__init__(user_id, name, email, phone, password_hash, status, token_version)
        self.__library_id = library_id          # ASSOCIATION: Librarian -> Library
        self.__employee_id = employee_id
        # The library code typed in the application. It is only a request.
        # The real library_id is set when the SuperAdmin approves.
        self.__requested_library_id = requested_library_id

    def get_library_id(self):
        return self.__library_id

    def get_requested_library_id(self):
        return self.__requested_library_id

    def get_role(self):
        return ROLE_LIBRARIAN

    def get_accessible_libraries(self):
        libraries = []
        if self.__library_id is not None:
            doc = libraries_col.find_one({"library_id": self.__library_id})
            if doc is not None:
                libraries.append(make_library(doc))
        return libraries

    # OVERRIDING: a Librarian manages only the assigned library
    def can_manage_library(self, library_id):
        return self.__library_id is not None and self.__library_id == library_id

    # OVERRIDING with super()
    def check_account_status(self):
        if self.get_status() == STATUS_PENDING:
            raise AppError("Your librarian application is waiting for SuperAdmin approval.", 403)
        if self.get_status() == STATUS_REJECTED:
            raise AppError("Your librarian application was rejected.", 403)
        super().check_account_status()

    def approve(self, library_id):
        # Approving and assigning happen together, so an approved librarian
        # never waits without a library.
        if self.get_status() != STATUS_PENDING:
            raise AppError("Only pending applications can be approved", 400)
        if library_id is None or str(library_id).strip() == "":
            raise AppError("Please choose a library for this librarian", 400)
        self.set_status(STATUS_ACTIVE)
        self.__library_id = library_id

    def reject(self):
        if self.get_status() != STATUS_PENDING:
            raise AppError("Only pending applications can be rejected", 400)
        self.set_status(STATUS_REJECTED)

    def assign_library(self, library_id):
        if self.get_status() != STATUS_ACTIVE:
            raise AppError("Only approved librarians can be assigned to a library", 400)
        # Only ONE library_id is saved, so one librarian can never have two libraries.
        self.__library_id = library_id

    def to_dict(self):
        data = super().to_dict()
        data["library_id"] = self.__library_id
        data["employee_id"] = self.__employee_id
        data["requested_library_id"] = self.__requested_library_id
        return data


class SuperAdmin(User):
    # INHERITANCE: a SuperAdmin can use the whole platform.
    def __init__(self, user_id, name, email, phone, password_hash, status, token_version, admin_id):
        super().__init__(user_id, name, email, phone, password_hash, status, token_version)
        self.__admin_id = admin_id

    def get_role(self):
        return ROLE_SUPERADMIN

    def get_accessible_libraries(self):
        libraries = []
        for doc in libraries_col.find().sort("name", ASCENDING):
            libraries.append(make_library(doc))
        return libraries

    def can_manage_library(self, library_id):
        return True

    def to_dict(self):
        data = super().to_dict()
        data["admin_id"] = self.__admin_id
        return data

# 8. OOP CLASSES - BOOKS AND COPIES

class BookCopy:
    # One PHYSICAL copy of a book. It belongs to one book and one library.
    def __init__(self, copy_id, book_id, library_id, barcode, shelf_location, status):
        self.__copy_id = copy_id
        self.__book_id = book_id
        self.__library_id = library_id
        self.__barcode = clean_text(barcode, "Barcode")
        self.__shelf_location = clean_text(shelf_location, "Shelf location")
        self.__status = status

    def get_copy_id(self):
        return self.__copy_id

    def get_library_id(self):
        return self.__library_id

    def get_barcode(self):
        return self.__barcode

    def get_status(self):
        return self.__status

    def update_status(self, new_status):
        if self.__status == COPY_BORROWED:
            raise AppError("A borrowed copy can change status only when it is returned", 400)
        if new_status not in MANUAL_COPY_STATUSES:
            raise AppError("Status must be one of: " + ", ".join(MANUAL_COPY_STATUSES), 400)
        self.__status = new_status

    def to_dict(self):
        return {
            "copy_id": self.__copy_id,
            "book_id": self.__book_id,
            "library_id": self.__library_id,
            "barcode": self.__barcode,
            "shelf_location": self.__shelf_location,
            "status": self.__status
        }

    def save_new(self):
        try:
            book_copies_col.insert_one(self.to_dict())
        except DuplicateKeyError:
            raise AppError("This barcode already exists in this library", 409)

    def save_changes(self):
        book_copies_col.update_one({"copy_id": self.__copy_id}, {"$set": self.to_dict()})


class Book:
    def __init__(self, book_id, library_id, title, author, isbn, category, description, status):
        self.__book_id = book_id
        self.__library_id = library_id
        self.__status = status
        self.__copies = []                      # COMPOSITION: the Book owns its copies
        self.update_details(title, author, isbn, category, description)

    def get_book_id(self):
        return self.__book_id

    def get_library_id(self):
        return self.__library_id

    def is_archived(self):
        return self.__status == BOOK_ARCHIVED

    # Optional argument: description=None
    def update_details(self, title, author, isbn, category, description=None):
        self.__title = clean_text(title, "Title")
        self.__author = clean_text(author, "Author")
        self.__isbn = clean_isbn(isbn)
        self.__category = clean_text(category, "Category")
        if description is None:
            description = ""
        self.__description = description.strip()

    def archive(self):
        if self.__status == BOOK_ARCHIVED:
            raise AppError("This book is already archived", 400)
        self.__status = BOOK_ARCHIVED

    def add_copy(self, copy_id, barcode, shelf_location):
        # COMPOSITION: the Book itself creates the BookCopy object.
        copy = BookCopy(copy_id, self.__book_id, self.__library_id, barcode, shelf_location, COPY_AVAILABLE)
        self.__copies.append(copy)
        return copy

    def load_copies(self):
        self.__copies = []
        for doc in book_copies_col.find({"book_id": self.__book_id}).sort("copy_id", ASCENDING):
            self.__copies.append(make_copy(doc))

    def to_document(self):
        return {
            "book_id": self.__book_id,
            "library_id": self.__library_id,
            "title": self.__title,
            "author": self.__author,
            "isbn": self.__isbn,
            "category": self.__category,
            "description": self.__description,
            "status": self.__status
        }

    # Optional argument: show_copies=False
    def to_dict(self, show_copies=False):
        data = self.to_document()
        data["total_copies"] = book_copies_col.count_documents({"book_id": self.__book_id})
        data["available_copies"] = count_available(self.__book_id)
        if show_copies:
            copy_list = []
            for copy in self.__copies:
                copy_list.append(copy.to_dict())
            data["copies"] = copy_list
        return data

    def save_new(self):
        try:
            books_col.insert_one(self.to_document())
        except DuplicateKeyError:
            raise AppError("A book with this ISBN already exists in this library", 409)

    def save_changes(self):
        try:
            books_col.update_one({"book_id": self.__book_id}, {"$set": self.to_document()})
        except DuplicateKeyError:
            raise AppError("A book with this ISBN already exists in this library", 409)

# 9. OOP CLASSES - POLICY AND STUDENT BENEFITS

class LibraryPolicy:
    # Rules of ONE library. All numbers come from MongoDB (set by the SuperAdmin).
    def __init__(self, policy_id, library_id, max_books, borrowing_days, fine_per_day,
                 reservation_allowed, renewal_allowed, max_renewals, renewal_days, block_if_unpaid_fines):
        self.__policy_id = policy_id
        self.__library_id = library_id
        self.update_policy(max_books, borrowing_days, fine_per_day, reservation_allowed,
                           renewal_allowed, max_renewals, renewal_days, block_if_unpaid_fines)

    def update_policy(self, max_books, borrowing_days, fine_per_day, reservation_allowed,
                      renewal_allowed, max_renewals, renewal_days, block_if_unpaid_fines):
        self.__max_books = check_whole_number(max_books, "Maximum books", 1)
        self.__borrowing_days = check_whole_number(borrowing_days, "Borrowing days", 1)
        if fine_per_day is None or not (fine_per_day >= 0):
            raise AppError("Fine per day cannot be negative", 400)
        self.__fine_per_day = round(fine_per_day, 2)
        self.__reservation_allowed = reservation_allowed
        self.__renewal_allowed = renewal_allowed
        self.__max_renewals = check_whole_number(max_renewals, "Maximum renewals", 0)
        self.__renewal_days = check_whole_number(renewal_days, "Renewal days", 1)
        self.__block_if_unpaid_fines = block_if_unpaid_fines

    def get_library_id(self):
        return self.__library_id

    def get_renewal_days(self):
        return self.__renewal_days

    def get_max_renewals(self):
        return self.__max_renewals

    def is_renewal_allowed(self):
        return self.__renewal_allowed

    def is_reservation_allowed(self):
        return self.__reservation_allowed

    def blocks_if_unpaid_fines(self):
        return self.__block_if_unpaid_fines

    def check_borrowing_limit(self, current_count):
        return current_count < self.__max_books

    def calculate_due_date(self, start_date):
        return start_date + timedelta(days=self.__borrowing_days)

    def calculate_fine(self, days_overdue):
        return round(days_overdue * self.__fine_per_day, 2)

    def to_dict(self):
        return {
            "policy_id": self.__policy_id,
            "library_id": self.__library_id,
            "max_books": self.__max_books,
            "borrowing_days": self.__borrowing_days,
            "fine_per_day": self.__fine_per_day,
            "reservation_allowed": self.__reservation_allowed,
            "renewal_allowed": self.__renewal_allowed,
            "max_renewals": self.__max_renewals,
            "renewal_days": self.__renewal_days,
            "block_if_unpaid_fines": self.__block_if_unpaid_fines
        }

    def save(self):
        library_policies_col.update_one({"library_id": self.__library_id},
                                        {"$set": self.to_dict()}, upsert=True)


class StudentBenefits:
    # Platform-wide benefits for Students. All values are saved in MongoDB.
    def __init__(self, is_active, free_renewal, extra_renewals, reservation_benefit, require_no_unpaid_fines):
        self.update_settings(is_active, free_renewal, extra_renewals, reservation_benefit, require_no_unpaid_fines)

    def update_settings(self, is_active, free_renewal, extra_renewals, reservation_benefit, require_no_unpaid_fines):
        self.__is_active = is_active
        self.__free_renewal = free_renewal
        self.__extra_renewals = check_whole_number(extra_renewals, "Extra renewals", 0)
        self.__reservation_benefit = reservation_benefit
        self.__require_no_unpaid_fines = require_no_unpaid_fines

    def get_extra_renewals(self):
        return self.__extra_renewals

    def is_eligible(self, user_id):
        # Eligibility condition: benefits must be on, and (if required) no unpaid fines.
        if not self.__is_active:
            return False
        if self.__require_no_unpaid_fines and get_user_outstanding(user_id) > 0:
            return False
        return True

    def can_use_free_renewal(self, user_id):
        return self.__free_renewal and self.is_eligible(user_id)

    def can_use_reservation_benefit(self, user_id):
        return self.__reservation_benefit and self.is_eligible(user_id)

    def to_dict(self):
        return {
            "is_active": self.__is_active,
            "free_renewal": self.__free_renewal,
            "extra_renewals": self.__extra_renewals,
            "reservation_benefit": self.__reservation_benefit,
            "require_no_unpaid_fines": self.__require_no_unpaid_fines
        }

    def save(self):
        data = self.to_dict()
        data["benefit_id"] = BENEFIT_DOC_ID
        student_benefits_col.update_one({"benefit_id": BENEFIT_DOC_ID}, {"$set": data}, upsert=True)

# 10. OOP CLASSES - LOAN AND RESERVATION

class Loan:
    # One borrowed PHYSICAL copy.
    def __init__(self, loan_id, user_id, library_id, book_id, copy_id,
                 borrow_date, due_date, return_date, status, renewal_count):
        self.__loan_id = loan_id
        self.__user_id = user_id
        self.__library_id = library_id
        self.__book_id = book_id
        self.__copy_id = copy_id
        self.__borrow_date = borrow_date
        self.__due_date = due_date
        self.__return_date = return_date
        self.__status = status
        self.__renewal_count = renewal_count

    def get_loan_id(self):
        return self.__loan_id

    def get_user_id(self):
        return self.__user_id

    def get_library_id(self):
        return self.__library_id

    def get_book_id(self):
        return self.__book_id

    def get_copy_id(self):
        return self.__copy_id

    def get_status(self):
        return self.__status

    def get_renewal_count(self):
        return self.__renewal_count

    def is_overdue(self, now):
        return self.__status == LOAN_BORROWED and self.__due_date < now

    def days_overdue(self, now):
        # Only FULL late days are counted.
        if self.__status == LOAN_RETURNED:
            end_time = self.__return_date
        else:
            end_time = now
        if end_time > self.__due_date:
            return (end_time - self.__due_date).days
        return 0

    def renew(self, extra_days):
        self.__due_date = self.__due_date + timedelta(days=extra_days)
        self.__renewal_count = self.__renewal_count + 1

    def mark_returned(self, return_date):
        self.__status = LOAN_RETURNED
        self.__return_date = return_date

    def to_document(self):
        return {
            "loan_id": self.__loan_id,
            "user_id": self.__user_id,
            "library_id": self.__library_id,
            "book_id": self.__book_id,
            "copy_id": self.__copy_id,
            "borrow_date": self.__borrow_date,
            "due_date": self.__due_date,
            "return_date": self.__return_date,
            "status": self.__status,
            "renewal_count": self.__renewal_count
        }

    def to_dict(self):
        now = now_time()
        return {
            "loan_id": self.__loan_id,
            "user_id": self.__user_id,
            "library_id": self.__library_id,
            "book_id": self.__book_id,
            "copy_id": self.__copy_id,
            "borrow_date": date_text(self.__borrow_date),
            "due_date": date_text(self.__due_date),
            "return_date": date_text(self.__return_date),
            "status": self.__status,
            "renewal_count": self.__renewal_count,
            "is_overdue": self.is_overdue(now),
            "days_overdue": self.days_overdue(now)
        }

    def save_new(self):
        loans_col.insert_one(self.to_document())

    def save_changes(self):
        loans_col.update_one({"loan_id": self.__loan_id}, {"$set": self.to_document()})

    def save_return(self):
        # Works only if the loan is STILL borrowed. This stops a double return.
        result = loans_col.update_one(
            {"loan_id": self.__loan_id, "status": LOAN_BORROWED},
            {"$set": {"status": LOAN_RETURNED, "return_date": self.__return_date}}
        )
        if result.matched_count == 0:
            raise AppError("This loan is already returned", 409)


class Reservation:
    def __init__(self, reservation_id, user_id, library_id, book_id, reservation_date, status):
        self.__reservation_id = reservation_id
        self.__user_id = user_id
        self.__library_id = library_id
        self.__book_id = book_id
        self.__reservation_date = reservation_date
        self.__status = status

    def get_reservation_id(self):
        return self.__reservation_id

    def get_user_id(self):
        return self.__user_id

    def get_library_id(self):
        return self.__library_id

    def get_book_id(self):
        return self.__book_id

    def get_status(self):
        return self.__status

    def cancel(self):
        if self.__status != RES_ACTIVE:
            raise AppError("Only an active reservation can be cancelled", 400)
        self.__status = RES_CANCELLED

    def fulfill(self):
        if self.__status != RES_ACTIVE:
            raise AppError("Only an active reservation can be fulfilled", 400)
        self.__status = RES_FULFILLED

    def to_document(self):
        return {
            "reservation_id": self.__reservation_id,
            "user_id": self.__user_id,
            "library_id": self.__library_id,
            "book_id": self.__book_id,
            "reservation_date": self.__reservation_date,
            "status": self.__status
        }

    def to_dict(self):
        data = self.to_document()
        data["reservation_date"] = date_text(self.__reservation_date)
        return data

    def save_new(self):
        try:
            reservations_col.insert_one(self.to_document())
        except DuplicateKeyError:
            raise AppError("You already have an active reservation for this book", 409)

    def save_changes(self):
        reservations_col.update_one({"reservation_id": self.__reservation_id},
                                    {"$set": self.to_document()})

# 11. OOP CLASSES - FINE, PAYMENT AND RECEIPT

class Fine:
    def __init__(self, fine_id, loan_id, user_id, library_id, amount, amount_paid,
                 status, created_date, last_payment_date):
        self.__fine_id = fine_id
        self.__loan_id = loan_id
        self.__user_id = user_id
        self.__library_id = library_id
        self.__amount = amount
        self.__amount_paid = amount_paid
        self.__status = status
        self.__created_date = created_date
        self.__last_payment_date = last_payment_date

    def get_fine_id(self):
        return self.__fine_id

    def get_user_id(self):
        return self.__user_id

    def get_library_id(self):
        return self.__library_id

    def get_amount_paid(self):
        return self.__amount_paid

    def get_status(self):
        return self.__status

    def get_last_payment_date(self):
        return self.__last_payment_date

    def get_outstanding(self):
        return round(self.__amount - self.__amount_paid, 2)

    def update_payment_status(self):
        if self.get_outstanding() <= 0:
            self.__status = FINE_PAID
        elif self.__amount_paid > 0:
            self.__status = FINE_PARTIAL
        else:
            self.__status = FINE_UNPAID

    def add_payment(self, amount, payment_date):
        if self.__status == FINE_PAID:
            raise AppError("This fine is already fully paid", 400)
        if amount > self.get_outstanding():
            raise AppError("Payment is more than the outstanding amount", 400)
        self.__amount_paid = round(self.__amount_paid + amount, 2)
        self.__last_payment_date = payment_date
        self.update_payment_status()

    def to_document(self):
        return {
            "fine_id": self.__fine_id,
            "loan_id": self.__loan_id,
            "user_id": self.__user_id,
            "library_id": self.__library_id,
            "amount": self.__amount,
            "amount_paid": self.__amount_paid,
            "status": self.__status,
            "created_date": self.__created_date,
            "last_payment_date": self.__last_payment_date
        }

    def to_dict(self):
        data = self.to_document()
        data["outstanding_amount"] = self.get_outstanding()
        data["created_date"] = date_text(self.__created_date)
        data["last_payment_date"] = date_text(self.__last_payment_date)
        return data

    def save_new(self):
        fines_col.insert_one(self.to_document())

    def save_payment(self, old_amount_paid):
        # Saves only if nobody else changed the fine in the meantime.
        # This stops two payments from the same click.
        result = fines_col.update_one(
            {"fine_id": self.__fine_id, "amount_paid": old_amount_paid},
            {"$set": {"amount_paid": self.__amount_paid, "status": self.__status,
                      "last_payment_date": self.__last_payment_date}}
        )
        if result.matched_count == 0:
            raise AppError("This fine was changed by another request. Please check it and try again.", 409)


class Payment:
    def __init__(self, payment_id, receipt_number, fine_id, user_id, library_id, amount,
                 payment_date, method, librarian_id, status, outstanding_after):
        self.__payment_id = payment_id
        self.__receipt_number = receipt_number
        self.__fine_id = fine_id
        self.__user_id = user_id
        self.__library_id = library_id
        self.__amount = amount
        self.__payment_date = payment_date
        self.__method = method
        self.__librarian_id = librarian_id
        self.__status = status
        self.__outstanding_after = outstanding_after

    def get_payment_id(self):
        return self.__payment_id

    def to_document(self):
        return {
            "payment_id": self.__payment_id,
            "receipt_number": self.__receipt_number,
            "fine_id": self.__fine_id,
            "user_id": self.__user_id,
            "library_id": self.__library_id,
            "amount": self.__amount,
            "payment_date": self.__payment_date,
            "method": self.__method,
            "librarian_id": self.__librarian_id,
            "status": self.__status,
            "outstanding_after": self.__outstanding_after
        }

    def to_dict(self):
        data = self.to_document()
        data["payment_date"] = date_text(self.__payment_date)
        return data

    def save_new(self):
        payments_col.insert_one(self.to_document())


RECEIPT_CSS = """
body { font-family: Georgia, 'Times New Roman', serif; color: #222; background: #f4f4f1; margin: 0; padding: 40px 16px; }
.receipt { max-width: 640px; margin: 0 auto; background: #ffffff; padding: 48px 56px; border: 1px solid #e0e0da; }
.brand { text-align: center; border-bottom: 1px solid #222; padding-bottom: 20px; }
.brand h1 { margin: 0; font-size: 28px; letter-spacing: 5px; text-transform: uppercase; font-weight: normal; }
.brand p { margin: 6px 0 0 0; font-size: 13px; font-style: italic; color: #666; }
.title { text-align: center; margin: 30px 0 6px 0; font-size: 16px; letter-spacing: 3px; text-transform: uppercase; }
.number { text-align: center; font-size: 13px; color: #666; }
.status { text-align: center; margin: 10px 0 30px 0; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #2d6a4f; }
h3 { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #888; margin: 28px 0 8px 0; font-weight: normal; border-bottom: 1px solid #e6e6e0; padding-bottom: 6px; }
table { width: 100%; border-collapse: collapse; }
td { padding: 5px 0; font-size: 14px; vertical-align: top; }
td.label { color: #777; width: 40%; }
td.value { text-align: right; }
.amount-box { margin: 32px 0 8px 0; padding: 22px; border: 1px solid #222; text-align: center; }
.amount-box .small { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #777; }
.amount-box .big { font-size: 34px; margin-top: 6px; }
.thanks { text-align: center; margin-top: 36px; padding-top: 22px; border-top: 1px solid #e6e6e0; font-size: 14px; line-height: 1.6; color: #444; }
.no-print { text-align: center; margin-top: 24px; }
.no-print button { font-family: inherit; padding: 8px 22px; border: 1px solid #222; background: #fff; cursor: pointer; }
@media print {
  body { background: #fff; padding: 0; }
  .receipt { border: none; padding: 0; max-width: 100%; }
  .no-print { display: none; }
}
"""


class Receipt:
    # Builds the receipt page from REAL saved records. The records are passed in as dictionaries.
    def __init__(self, payment, fine, user, library, librarian, loan, book):
        self.__payment = payment
        self.__fine = fine
        self.__user = user
        self.__library = library
        self.__librarian = librarian
        self.__loan = loan
        self.__book = book

    def value(self, record, key):
        # Safe text from a record. Shows "-" if the record or the key is missing.
        if record is None or key not in record or record[key] is None:
            return "-"
        return html.escape(str(record[key]))

    def money(self, number):
        return html.escape(CURRENCY_LABEL) + " " + format(number, ".2f")

    def nice_date(self, record, key):
        if record is None or record.get(key) is None:
            return "-"
        return record[key].strftime("%d %B %Y, %H:%M") + " UTC"

    def row(self, label, text):
        return "<tr><td class='label'>" + label + "</td><td class='value'>" + text + "</td></tr>"

    def to_html(self):
        p = self.__payment
        if p["outstanding_after"] <= 0:
            status_text = "Payment completed - fine fully paid"
        else:
            status_text = "Payment received - partial payment"

        library_address = "-"
        if self.__library is not None:
            library_address = html.escape(self.__library["address"]["street"] + ", " + self.__library["address"]["city"])

        page = "<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'>"
        page += "<meta name='viewport' content='width=device-width, initial-scale=1'>"
        page += "<title>Receipt " + self.value(p, "receipt_number") + " - ShelfSpace</title>"
        page += "<style>" + RECEIPT_CSS + "</style></head><body><div class='receipt'>"

        page += "<div class='brand'><h1>ShelfSpace</h1><p>Where Every Book Finds Its Reader</p></div>"
        page += "<div class='title'>Fine Payment Receipt</div>"
        page += "<div class='number'>Receipt No. " + self.value(p, "receipt_number") + "</div>"
        page += "<div class='status'>" + status_text + "</div>"

        page += "<h3>Payment</h3><table>"
        page += self.row("Payment date", html.escape(self.nice_date(p, "payment_date")))
        page += self.row("Payment ID", self.value(p, "payment_id"))
        page += self.row("Payment method", self.value(p, "method"))
        page += self.row("Payment status", self.value(p, "status"))
        page += "</table>"

        page += "<h3>Paid by</h3><table>"
        page += self.row("Name", self.value(self.__user, "name"))
        page += self.row("Email", self.value(self.__user, "email"))
        page += self.row("User ID", self.value(self.__user, "user_id"))
        page += "</table>"

        page += "<h3>Library</h3><table>"
        page += self.row("Name", self.value(self.__library, "name"))
        page += self.row("Code", self.value(self.__library, "library_code"))
        page += self.row("Address", library_address)
        page += "</table>"

        page += "<h3>Fine details</h3><table>"
        page += self.row("Fine ID", self.value(self.__fine, "fine_id"))
        page += self.row("Book", self.value(self.__book, "title"))
        page += self.row("Loan ID", self.value(self.__fine, "loan_id"))
        page += self.row("Due date", html.escape(self.nice_date(self.__loan, "due_date")))
        page += self.row("Returned on", html.escape(self.nice_date(self.__loan, "return_date")))
        if self.__fine is not None:
            page += self.row("Total fine", self.money(self.__fine["amount"]))
        page += "</table>"

        page += "<div class='amount-box'><div class='small'>Amount paid</div>"
        page += "<div class='big'>" + self.money(p["amount"]) + "</div></div>"
        page += "<table>" + self.row("Outstanding balance", self.money(p["outstanding_after"])) + "</table>"

        page += "<h3>Received by</h3><table>"
        page += self.row("Librarian", self.value(self.__librarian, "name"))
        page += self.row("Librarian ID", self.value(p, "librarian_id"))
        page += "</table>"

        page += "<div class='thanks'>Thank you for settling your account with us.<br>"
        page += "We truly appreciate your care for our shared books and wish you many more happy hours of reading.</div>"
        page += "<div class='no-print'><button onclick='window.print()'>Print receipt</button></div>"
        page += "</div></body></html>"
        return page

# 12. OOP CLASSES - RECOMMENDATIONS AND REPORTS 

# 12. OOP CLASSES - RECOMMENDATIONS AND REPORTS 

class RecommendationEngine:
    # Gives every available book a score and returns the best ones.
    # The four weights are saved by the SuperAdmin in MongoDB (nothing is hardcoded).
    def __init__(self, category_weight, history_weight, popularity_weight, availability_weight):
        self.update_weights(category_weight, history_weight, popularity_weight, availability_weight)

    def check_weight(self, value, name):
        # "not (value >= 0)" also stops NaN
        if value is None or not (value >= 0):
            raise AppError(name + " cannot be negative", 400)
        return value

    def update_weights(self, category_weight, history_weight, popularity_weight, availability_weight):
        self.__category_weight = self.check_weight(category_weight, "Category weight")
        self.__history_weight = self.check_weight(history_weight, "History weight")
        self.__popularity_weight = self.check_weight(popularity_weight, "Popularity weight")
        self.__availability_weight = self.check_weight(availability_weight, "Availability weight")

    def calculate_score(self, matches_interest, history_share, popularity_share, availability_share):
        # history_share, popularity_share and availability_share are numbers from 0 to 1.
        score = 0
        if matches_interest:
            score = score + self.__category_weight
        score = score + self.__history_weight * history_share
        score = score + self.__popularity_weight * popularity_share
        score = score + self.__availability_weight * availability_share
        return round(score, 3)

    def recommend_books(self, user, limit):
        allowed_ids = []
        for library in user.get_accessible_libraries():
            allowed_ids.append(library.get_library_id())

        interests = load_interests(user.get_user_id())

        # Step 1: the user's own borrowing history
        borrowed_book_ids = set()
        category_counts = {}
        total_loans = 0
        for loan_doc in loans_col.find({"user_id": user.get_user_id()}):
            borrowed_book_ids.add(loan_doc["book_id"])
            total_loans = total_loans + 1
            old_book = books_col.find_one({"book_id": loan_doc["book_id"]})
            if old_book is not None:
                category = old_book["category"].lower()
                category_counts[category] = category_counts.get(category, 0) + 1

        # Step 2: how popular is each book (number of loans)
        loan_counts = {}
        most_loans = 0
        for loan_doc in loans_col.find({"library_id": {"$in": allowed_ids}}, {"book_id": 1}):
            book_id = loan_doc["book_id"]
            loan_counts[book_id] = loan_counts.get(book_id, 0) + 1
            if loan_counts[book_id] > most_loans:
                most_loans = loan_counts[book_id]

        # Step 3: score every available book
        results = []
        for book_doc in books_col.find({"library_id": {"$in": allowed_ids}, "status": BOOK_ACTIVE}):
            book_id = book_doc["book_id"]
            if book_id in borrowed_book_ids:
                continue                       # do not recommend a book the user already borrowed
            available = count_available(book_id)
            if available == 0:
                continue                       # only available books are recommended
            total_copies = book_copies_col.count_documents({"book_id": book_id})

            category = book_doc["category"].lower()
            matches_interest = category in interests          # simple list search

            history_share = 0
            if total_loans > 0:
                history_share = category_counts.get(category, 0) / total_loans
            popularity_share = 0
            if most_loans > 0:
                popularity_share = loan_counts.get(book_id, 0) / most_loans
            availability_share = available / total_copies

            score = self.calculate_score(matches_interest, history_share, popularity_share, availability_share)

            reasons = ["Copies are available now"]
            if matches_interest:
                reasons.append("Matches your interest: " + category)
            if history_share > 0:
                reasons.append("You borrowed books in this category before")
            if loan_counts.get(book_id, 0) > 0:
                reasons.append("Other readers borrowed this book")

            results.append({"book": make_book(book_doc).to_dict(), "score": score, "reasons": reasons})

        # Step 4: sort (best first) and keep only the top books
        results = sort_high_to_low(results, "score")
        return results[:limit]

    def to_dict(self):
        return {
            "category_weight": self.__category_weight,
            "history_weight": self.__history_weight,
            "popularity_weight": self.__popularity_weight,
            "availability_weight": self.__availability_weight
        }

    def save(self):
        data = self.to_dict()
        data["user_id"] = WEIGHTS_DOC_ID
        user_preferences_col.update_one({"user_id": WEIGHTS_DOC_ID}, {"$set": data}, upsert=True)


class Report:
    # Builds reports from real database records.
    # library_ids is the list of libraries this report may look at.
    def __init__(self, report_type, library_ids):
        self.__report_type = report_type
        self.__library_ids = library_ids

    def get_popular_books(self, limit):
        counts = {}
        for loan_doc in loans_col.find({"library_id": {"$in": self.__library_ids}}):
            book_id = loan_doc["book_id"]
            counts[book_id] = counts.get(book_id, 0) + 1

        items = []
        for book_id in counts:
            book_doc = books_col.find_one({"book_id": book_id})
            if book_doc is None:
                continue
            items.append({
                "book_id": book_id,
                "title": book_doc["title"],
                "author": book_doc["author"],
                "category": book_doc["category"],
                "library_id": book_doc["library_id"],
                "times_borrowed": counts[book_id]
            })
        items = sort_high_to_low(items, "times_borrowed")
        return items[:limit]

    def get_overdue_books(self):
        now = now_time()
        query = {"library_id": {"$in": self.__library_ids}, "status": LOAN_BORROWED, "due_date": {"$lt": now}}
        items = []
        for loan_doc in loans_col.find(query).sort("due_date", ASCENDING):
            loan = make_loan(loan_doc)
            book_doc = books_col.find_one({"book_id": loan_doc["book_id"]})
            user_doc = users_col.find_one({"user_id": loan_doc["user_id"]})

            title = "-"
            if book_doc is not None:
                title = book_doc["title"]
            user_name = "-"
            if user_doc is not None:
                user_name = user_doc["name"]

            estimated_fine = 0
            policy = load_policy(loan.get_library_id())
            if policy is not None:
                estimated_fine = policy.calculate_fine(loan.days_overdue(now))

            items.append({
                "loan_id": loan.get_loan_id(),
                "library_id": loan.get_library_id(),
                "book_id": loan.get_book_id(),
                "title": title,
                "user_id": loan.get_user_id(),
                "user_name": user_name,
                "due_date": date_text(loan_doc["due_date"]),
                "days_overdue": loan.days_overdue(now),
                "estimated_fine": estimated_fine
            })
        return items

    def get_borrowing_trends(self):
        # Number of loans in each month, oldest month first.
        counts = {}
        for loan_doc in loans_col.find({"library_id": {"$in": self.__library_ids}}):
            month = loan_doc["borrow_date"].strftime("%Y-%m")
            counts[month] = counts.get(month, 0) + 1

        items = []
        for month in sorted(counts.keys()):
            items.append({"month": month, "loans": counts[month]})
        return items

    def get_library_summary(self, library_id):
        library_doc = find_doc(libraries_col, "library_id", library_id, "Library")
        now = now_time()

        total_fined = 0
        total_paid = 0
        for fine_doc in fines_col.find({"library_id": library_id}):
            total_fined = total_fined + fine_doc["amount"]
            total_paid = total_paid + fine_doc["amount_paid"]

        return {
            "library_id": library_id,
            "library_code": library_doc["library_code"],
            "library_name": library_doc["name"],
            "total_books": books_col.count_documents({"library_id": library_id}),
            "active_books": books_col.count_documents({"library_id": library_id, "status": BOOK_ACTIVE}),
            "total_copies": book_copies_col.count_documents({"library_id": library_id}),
            "available_copies": book_copies_col.count_documents({"library_id": library_id, "status": COPY_AVAILABLE}),
            "total_loans": loans_col.count_documents({"library_id": library_id}),
            "active_loans": loans_col.count_documents({"library_id": library_id, "status": LOAN_BORROWED}),
            "overdue_loans": loans_col.count_documents(
                {"library_id": library_id, "status": LOAN_BORROWED, "due_date": {"$lt": now}}),
            "active_reservations": reservations_col.count_documents({"library_id": library_id, "status": RES_ACTIVE}),
            "total_fines": round(total_fined, 2),
            "fines_paid": round(total_paid, 2),
            "fines_outstanding": round(total_fined - total_paid, 2)
        }

    def get_platform_summary(self):
        users_by_role = {}
        for role in ALL_ROLES:
            users_by_role[role] = users_col.count_documents({"role": role})

        libraries = []
        total_fines_outstanding = 0
        for library_id in self.__library_ids:
            summary = self.get_library_summary(library_id)
            libraries.append(summary)
            total_fines_outstanding = total_fines_outstanding + summary["fines_outstanding"]

        return {
            "total_libraries": libraries_col.count_documents({}),
            "active_libraries": libraries_col.count_documents({"status": STATUS_ACTIVE}),
            "users_by_role": users_by_role,
            "total_books": books_col.count_documents({}),
            "total_copies": book_copies_col.count_documents({}),
            "total_loans": loans_col.count_documents({}),
            "active_loans": loans_col.count_documents({"status": LOAN_BORROWED}),
            "total_fines_outstanding": round(total_fines_outstanding, 2),
            "libraries": libraries
        }

    # ----- CSV file handling -----
    @handle_file_errors
    def export_to_csv(self, rows, library_label):
        if len(rows) == 0:
            raise AppError("There is no data to export yet", 404)

        time_text = now_time().strftime("%Y%m%d_%H%M%S")
        file_name = self.__report_type + "_" + library_label + "_" + time_text + ".csv"
        full_path = os.path.join(REPORT_FOLDER, file_name)

        field_names = list(rows[0].keys())
        with open(full_path, "w", newline="", encoding="utf-8") as file:
            writer = csv.DictWriter(file, fieldnames=field_names)
            writer.writeheader()
            for row in rows:
                clean_row = {}
                for key in row:
                    clean_row[key] = safe_csv_value(row[key])
                writer.writerow(clean_row)
        return file_name

    @handle_file_errors
    def read_csv(self, file_name):
        full_path = os.path.join(REPORT_FOLDER, file_name)
        if not os.path.exists(full_path):
            raise AppError("The report file was not found on the server", 404)
        rows = []
        with open(full_path, "r", newline="", encoding="utf-8") as file:
            reader = csv.DictReader(file)
            for row in reader:
                rows.append(row)
        return rows

    def save_record(self, file_name, scope_id, user_id):
        # Saves a note in MongoDB that this file was created.
        report_id = get_next_id(PREFIX_REPORT)
        reports_col.insert_one({
            "report_id": report_id,
            "report_type": self.__report_type,
            "library_id": scope_id,
            "file_name": file_name,
            "generated_by": user_id,
            "generated_date": now_time()
        })
        return report_id

# 13. FUNCTIONS THAT BUILD OBJECTS FROM DATABASE RECORDS

def make_user(doc):
    # Chooses the correct child class from the saved role.
    role = doc.get("role")
    user_id = doc["user_id"]
    name = doc["name"]
    email = doc["email"]
    phone = doc.get("phone", "")
    password_hash = doc["password_hash"]
    status = doc["status"]
    token_version = doc.get("token_version", 0)

    if role == ROLE_STUDENT:
        return Student(user_id, name, email, phone, password_hash, status, token_version,
                       doc.get("library_id"), doc.get("roll_number", ""), doc.get("institution_name", ""))
    elif role == ROLE_MEMBER:
        return Member(user_id, name, email, phone, password_hash, status, token_version,
                      doc.get("member_id", ""))
    elif role == ROLE_LIBRARIAN:
        return Librarian(user_id, name, email, phone, password_hash, status, token_version,
                         doc.get("library_id"), doc.get("employee_id", ""),
                         doc.get("requested_library_id"))
    elif role == ROLE_SUPERADMIN:
        return SuperAdmin(user_id, name, email, phone, password_hash, status, token_version,
                          doc.get("admin_id", ""))
    else:
        raise AppError("Unknown user role", 500)


def make_library(doc):
    return Library(doc["library_id"], doc["library_code"], doc["name"], doc["library_type"],
                   doc["address"]["street"], doc["address"]["city"], doc.get("phone", ""), doc["status"])


def make_book(doc):
    return Book(doc["book_id"], doc["library_id"], doc["title"], doc["author"], doc["isbn"],
                doc["category"], doc.get("description", ""), doc["status"])


def make_copy(doc):
    return BookCopy(doc["copy_id"], doc["book_id"], doc["library_id"], doc["barcode"],
                    doc["shelf_location"], doc["status"])


def make_policy(doc):
    return LibraryPolicy(doc["policy_id"], doc["library_id"], doc["max_books"], doc["borrowing_days"],
                         doc["fine_per_day"], doc["reservation_allowed"], doc["renewal_allowed"],
                         doc["max_renewals"], doc["renewal_days"], doc["block_if_unpaid_fines"])


def make_loan(doc):
    return Loan(doc["loan_id"], doc["user_id"], doc["library_id"], doc["book_id"], doc["copy_id"],
                doc["borrow_date"], doc["due_date"], doc.get("return_date"), doc["status"],
                doc.get("renewal_count", 0))


def make_reservation(doc):
    return Reservation(doc["reservation_id"], doc["user_id"], doc["library_id"], doc["book_id"],
                       doc["reservation_date"], doc["status"])


def make_fine(doc):
    return Fine(doc["fine_id"], doc["loan_id"], doc["user_id"], doc["library_id"], doc["amount"],
                doc["amount_paid"], doc["status"], doc["created_date"], doc.get("last_payment_date"))


def find_user(user_id):
    return make_user(find_doc(users_col, "user_id", user_id, "User"))


def find_librarian(user_id):
    user = find_user(user_id)
    if user.get_role() != ROLE_LIBRARIAN:
        raise AppError("This user is not a librarian", 400)
    return user


def find_library(library_id):
    return make_library(find_doc(libraries_col, "library_id", library_id, "Library"))


def find_book(book_id):
    return make_book(find_doc(books_col, "book_id", book_id, "Book"))


def load_policy(library_id):
    # Gives None when the SuperAdmin has not saved a policy yet.
    doc = library_policies_col.find_one({"library_id": library_id})
    if doc is None:
        return None
    return make_policy(doc)


def need_policy(library_id):
    policy = load_policy(library_id)
    if policy is None:
        raise AppError("This library has no policy yet. The SuperAdmin must set it first.", 400)
    return policy


def load_benefits():
    doc = student_benefits_col.find_one({"benefit_id": BENEFIT_DOC_ID})
    if doc is None:
        return None
    return StudentBenefits(doc["is_active"], doc["free_renewal"], doc["extra_renewals"],
                           doc["reservation_benefit"], doc["require_no_unpaid_fines"])


def load_engine():
    # Gives None when the SuperAdmin has not saved the weights yet.
    doc = user_preferences_col.find_one({"user_id": WEIGHTS_DOC_ID})
    if doc is None:
        return None
    return RecommendationEngine(doc["category_weight"], doc["history_weight"],
                                doc["popularity_weight"], doc["availability_weight"])


def load_interests(user_id):
    doc = user_preferences_col.find_one({"user_id": user_id})
    if doc is None:
        return []
    return doc["interests"]

# 14. BUSINESS FUNCTIONS (borrowing, returning, renewing, reserving, paying)

def count_available(book_id):
    return book_copies_col.count_documents({"book_id": book_id, "status": COPY_AVAILABLE})


def get_user_outstanding(user_id, library_id=None):
    # Adds up the unpaid money of a user (in one library, or in all libraries).
    query = {"user_id": user_id, "status": {"$ne": FINE_PAID}}
    if library_id is not None:
        query["library_id"] = library_id
    total = 0
    for doc in fines_col.find(query):
        total = total + make_fine(doc).get_outstanding()
    return round(total, 2)


def get_queue(book_id):
    # FIFO: the oldest active reservation is first.
    queue = []
    cursor = reservations_col.find({"book_id": book_id, "status": RES_ACTIVE})
    cursor = cursor.sort([("reservation_date", ASCENDING), ("reservation_id", ASCENDING)])
    for doc in cursor:
        queue.append(make_reservation(doc))
    return queue


def find_queue_position(reservation):
    position = 1
    for item in get_queue(reservation.get_book_id()):
        if item.get_reservation_id() == reservation.get_reservation_id():
            return position
        position = position + 1
    return None


def check_reservation_queue(user_id, book_id):
    # Rule: the first N people in the queue can take the N free copies.
    # Gives back the user's reservation if he has one, otherwise None.
    available = count_available(book_id)
    if available == 0:
        raise AppError("No copy of this book is available right now. You can reserve it.", 409)

    queue = get_queue(book_id)
    position = -1
    index = 0
    for reservation in queue:
        if reservation.get_user_id() == user_id:
            position = index
        index = index + 1

    if position == -1:
        if available <= len(queue):
            raise AppError("All free copies are kept for users in the reservation queue", 409)
        return None
    if position >= available:
        raise AppError("You are number " + str(position + 1) + " in the queue. Please wait for your turn.", 409)
    return queue[position]


def claim_copy(book_id, copy_id):
    # ONE database command checks "available" and sets "borrowed".
    # So two users can never get the same copy.
    query = {"book_id": book_id, "status": COPY_AVAILABLE}
    if copy_id is not None:
        query["copy_id"] = copy_id
    copy_doc = book_copies_col.find_one_and_update(
        query, {"$set": {"status": COPY_BORROWED}},
        sort=[("copy_id", ASCENDING)], return_document=ReturnDocument.AFTER)
    if copy_doc is None:
        raise AppError("This copy is not available", 409)
    return copy_doc


def release_copy(copy_id):
    book_copies_col.update_one({"copy_id": copy_id}, {"$set": {"status": COPY_AVAILABLE}})


def issue_loan(borrower, book, copy_id):
    library_id = book.get_library_id()
    library = find_library(library_id)

    # 1. Checks (nothing is changed yet)
    if not library.is_active():
        raise AppError("This library is not active", 400)
    if not borrower.can_access_library(library_id):
        raise AppError("This user cannot borrow from this library", 403)
    if book.is_archived():
        raise AppError("This book is archived and cannot be borrowed", 400)

    policy = need_policy(library_id)

    current_count = loans_col.count_documents(
        {"user_id": borrower.get_user_id(), "library_id": library_id, "status": LOAN_BORROWED})
    if not policy.check_borrowing_limit(current_count):
        raise AppError("Borrowing limit of this library is reached", 409)

    if loans_col.find_one({"user_id": borrower.get_user_id(), "book_id": book.get_book_id(),
                           "status": LOAN_BORROWED}) is not None:
        raise AppError("This user already has a copy of this book", 409)

    if policy.blocks_if_unpaid_fines() and get_user_outstanding(borrower.get_user_id(), library_id) > 0:
        raise AppError("Please pay the unpaid fines before borrowing again", 409)

    reservation = check_reservation_queue(borrower.get_user_id(), book.get_book_id())

    # 2. Take the copy (safe against two users at the same time)
    copy_doc = claim_copy(book.get_book_id(), copy_id)

    # 3. Save the loan. If something fails, undo the copy status.
    now = now_time()
    loan = Loan(get_next_id(PREFIX_LOAN), borrower.get_user_id(), library_id, book.get_book_id(),
                copy_doc["copy_id"], now, policy.calculate_due_date(now), None, LOAN_BORROWED, 0)
    try:
        loan.save_new()
        if reservation is not None:
            reservation.fulfill()
            reservation.save_changes()
    except PyMongoError:
        release_copy(copy_doc["copy_id"])
        loans_col.delete_one({"loan_id": loan.get_loan_id()})
        raise AppError("The loan could not be completed. Nothing was changed. Please try again.", 500)
    return loan


def undo_return(loan):
    loans_col.update_one({"loan_id": loan.get_loan_id()},
                         {"$set": {"status": LOAN_BORROWED, "return_date": None}})
    book_copies_col.update_one({"copy_id": loan.get_copy_id()}, {"$set": {"status": COPY_BORROWED}})
    fines_col.delete_one({"loan_id": loan.get_loan_id()})


def process_return(loan):
    if loan.get_status() != LOAN_BORROWED:
        raise AppError("This book is already returned", 400)

    now = now_time()
    loan.mark_returned(now)
    loan.save_return()

    fine = None
    try:
        release_copy(loan.get_copy_id())
        days = loan.days_overdue(now)
        if days > 0:
            policy = need_policy(loan.get_library_id())
            amount = policy.calculate_fine(days)
            if amount > 0:
                fine = Fine(get_next_id(PREFIX_FINE), loan.get_loan_id(), loan.get_user_id(),
                            loan.get_library_id(), amount, 0.0, FINE_UNPAID, now, None)
                fine.save_new()
    except (PyMongoError, AppError):
        undo_return(loan)
        raise
    return fine


def renew_loan(loan):
    if loan.get_status() != LOAN_BORROWED:
        raise AppError("Only a borrowed book can be renewed", 400)
    if loan.is_overdue(now_time()):
        raise AppError("An overdue loan cannot be renewed. Please return the book.", 400)

    policy = need_policy(loan.get_library_id())
    borrower = find_user(loan.get_user_id())

    # Normal rule from the library policy
    allowed_renewals = 0
    if policy.is_renewal_allowed():
        allowed_renewals = policy.get_max_renewals()

    # Student benefit (only if saved settings say so)
    if borrower.get_role() == ROLE_STUDENT:
        benefits = load_benefits()
        if benefits is not None and benefits.can_use_free_renewal(borrower.get_user_id()):
            allowed_renewals = policy.get_max_renewals() + benefits.get_extra_renewals()

    if allowed_renewals == 0:
        raise AppError("Renewals are not allowed for this loan", 400)
    if loan.get_renewal_count() >= allowed_renewals:
        raise AppError("Renewal limit reached", 400)

    loan.renew(policy.get_renewal_days())
    loan.save_changes()


def create_reservation(user, book):
    library_id = book.get_library_id()
    user_id = user.get_user_id()

    if not find_library(library_id).is_active():
        raise AppError("This library is not active", 400)
    if not user.can_access_library(library_id):
        raise AppError("You cannot reserve in this library", 403)
    if book.is_archived():
        raise AppError("This book is archived and cannot be reserved", 400)

    policy = need_policy(library_id)
    reservation_ok = policy.is_reservation_allowed()
    if user.get_role() == ROLE_STUDENT:
        benefits = load_benefits()
        if benefits is not None and benefits.can_use_reservation_benefit(user_id):
            reservation_ok = True
    if not reservation_ok:
        raise AppError("Reservations are not available in this library", 400)

    if loans_col.find_one({"user_id": user_id, "book_id": book.get_book_id(), "status": LOAN_BORROWED}) is not None:
        raise AppError("You already have a copy of this book", 409)
    if reservations_col.find_one({"user_id": user_id, "book_id": book.get_book_id(), "status": RES_ACTIVE}) is not None:
        raise AppError("You already have an active reservation for this book", 409)

    if count_available(book.get_book_id()) > len(get_queue(book.get_book_id())):
        raise AppError("A copy is available. Please borrow the book instead of reserving it.", 409)

    reservation = Reservation(get_next_id(PREFIX_RESERVATION), user_id, library_id,
                              book.get_book_id(), now_time(), RES_ACTIVE)
    reservation.save_new()
    return reservation


def record_payment(fine, librarian, amount, method):
    amount = check_money(amount, "Amount")
    method = clean_text(method, "Payment method")
    payment_id = get_next_id(PREFIX_PAYMENT)
    receipt_number = get_next_id(PREFIX_RECEIPT)
    now = now_time()

    old_paid = fine.get_amount_paid()
    old_status = fine.get_status()
    old_date = fine.get_last_payment_date()

    fine.add_payment(amount, now)       # checks the amount and updates the object (memory only)

    # Build the payment BEFORE saving anything, so a coding mistake can never leave half-saved data.
    payment = Payment(payment_id, receipt_number, fine.get_fine_id(), fine.get_user_id(),
                      fine.get_library_id(), amount, now, method, librarian.get_user_id(),
                      PAYMENT_COMPLETED, fine.get_outstanding())

    fine.save_payment(old_paid)         # saves the fine safely
    try:
        payment.save_new()
    except PyMongoError:
        # Undo the fine change so the fine and payments stay correct.
        fines_col.update_one({"fine_id": fine.get_fine_id()},
                             {"$set": {"amount_paid": old_paid, "status": old_status,
                                       "last_payment_date": old_date}})
        raise AppError("The payment could not be saved. Nothing was changed. Please try again.", 500)
    return payment

# 15. REQUEST MODELS (what the frontend sends)

class StudentRegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    library_id: str
    roll_number: str
    institution_name: str
    phone: str = None


class MemberRegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    phone: str = None


class LibrarianApplyRequest(BaseModel):
    name: str
    email: str
    password: str
    employee_id: str
    library_code: str
    phone: str = None


class SetupSuperAdminRequest(BaseModel):
    setup_key: str
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    name: str
    phone: str = None


class LibraryCreateRequest(BaseModel):
    name: str
    library_code: str
    library_type: str
    street: str
    city: str
    phone: str = None


class LibraryUpdateRequest(BaseModel):
    name: str
    library_type: str
    street: str
    city: str
    phone: str = None


class AssignLibraryRequest(BaseModel):
    library_id: str


class ApproveLibrarianRequest(BaseModel):
    # Optional. If it is empty, the library the librarian applied for is used.
    library_id: str = None


class UserStatusRequest(BaseModel):
    status: str


class BookRequest(BaseModel):
    library_id: str = None          # only the SuperAdmin must send this
    title: str
    author: str
    isbn: str
    category: str
    description: str = None


class BookUpdateRequest(BaseModel):
    title: str
    author: str
    isbn: str
    category: str
    description: str = None


class CopyItem(BaseModel):
    barcode: str
    shelf_location: str


class AddCopiesRequest(BaseModel):
    copies: list[CopyItem]


class CopyStatusRequest(BaseModel):
    status: str


class PolicyRequest(BaseModel):
    max_books: int
    borrowing_days: int
    fine_per_day: float
    reservation_allowed: bool
    renewal_allowed: bool
    max_renewals: int
    renewal_days: int
    block_if_unpaid_fines: bool


class BenefitsRequest(BaseModel):
    is_active: bool
    free_renewal: bool
    extra_renewals: int
    reservation_benefit: bool
    require_no_unpaid_fines: bool


class LoanRequest(BaseModel):
    book_id: str
    user_id: str = None             # only a Librarian / SuperAdmin sends this
    copy_id: str = None             # optional: a specific copy


class ReservationRequest(BaseModel):
    book_id: str


class PaymentRequest(BaseModel):
    amount: float
    method: str


class InterestsRequest(BaseModel):
    interests: list[str]


class RecommendationSettingsRequest(BaseModel):
    category_weight: float
    history_weight: float
    popularity_weight: float
    availability_weight: float


class ReportExportRequest(BaseModel):
    report_type: str
    library_id: str = None
    limit: int = None               # used only by popular_books

# 16. FASTAPI APP, CORS AND ERROR HANDLERS

app = FastAPI(title="ShelfSpace API")


@app.get("/")
def api_home():
    return {"message": "ShelfSpace API is running", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health_check():
    try:
        client.admin.command("ping")
        return {"status": "ok", "database": "connected"}
    except PyMongoError:
        return JSONResponse(
            status_code=503,
            content={"status": "error", "database": "unavailable"},
        )


app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
def handle_app_error(request: Request, error: AppError):
    return JSONResponse(status_code=error.status_code, content={"message": error.message})


@app.exception_handler(PyMongoError)
def handle_database_error(request: Request, error: PyMongoError):
    return JSONResponse(status_code=503, content={"message": "Database problem. Please try again later."})


@app.exception_handler(RequestValidationError)
def handle_validation_error(request: Request, error: RequestValidationError):
    bad_fields = []
    for item in error.errors():
        bad_fields.append(str(item["loc"][-1]))
    return JSONResponse(status_code=422, content={"message": "Missing or invalid fields", "fields": bad_fields})


@app.exception_handler(Exception)
def handle_unknown_error(request: Request, error: Exception):
    return JSONResponse(status_code=500, content={"message": "Something went wrong on the server"})

# 17. WHO IS CALLING THE API? (login and permission checks)

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    if credentials is None:
        raise AppError("Please log in first", 401)

    payload = read_token(credentials.credentials)
    doc = users_col.find_one({"user_id": payload.get("sub")})
    if doc is None:
        raise AppError("User no longer exists", 401)

    # After logout the saved version is bigger than the token version.
    if doc.get("token_version", 0) != payload.get("ver"):
        raise AppError("This session is no longer valid. Please log in again.", 401)

    user = make_user(doc)
    user.check_account_status()
    return user


def need_role(user, role_name):
    if user.get_role() != role_name:
        raise AppError("You do not have permission to do this", 403)


def need_staff(user):
    if user.get_role() != ROLE_LIBRARIAN and user.get_role() != ROLE_SUPERADMIN:
        raise AppError("Only a Librarian or SuperAdmin can do this", 403)


def need_reader(user):
    if user.get_role() != ROLE_STUDENT and user.get_role() != ROLE_MEMBER:
        raise AppError("Only Students and Members can do this", 403)


def need_manager(user, library_id):
    # Uses POLYMORPHISM: each role answers can_manage_library() differently.
    if not user.can_manage_library(library_id):
        raise AppError("You do not have permission to manage this library", 403)


def need_owner_or_manager(user, owner_user_id, library_id):
    if user.get_user_id() == owner_user_id:
        return
    need_manager(user, library_id)


def pick_library_id(user, given_id):
    # We never trust the library id from the frontend for a Librarian.
    if user.get_role() == ROLE_LIBRARIAN:
        if user.get_library_id() is None:
            raise AppError("You are not assigned to a library yet", 403)
        if given_id is not None and given_id.strip() != "" and given_id.strip() != user.get_library_id():
            raise AppError("You can work only in your assigned library", 403)
        return user.get_library_id()
    if user.get_role() == ROLE_SUPERADMIN:
        if given_id is None or given_id.strip() == "":
            raise AppError("library_id is required", 400)
        find_library(given_id.strip())
        return given_id.strip()
    raise AppError("You do not have permission to do this", 403)


# Optional arguments (= None) again show simple "overloading".
def make_scope_query(user, user_id=None, library_id=None):
    # Decides which records this user is allowed to see.
    query = {}
    role = user.get_role()
    if role == ROLE_STUDENT or role == ROLE_MEMBER:
        query["user_id"] = user.get_user_id()
    elif role == ROLE_LIBRARIAN:
        if user.get_library_id() is None:
            raise AppError("You are not assigned to a library yet", 403)
        query["library_id"] = user.get_library_id()
        if user_id is not None:
            query["user_id"] = user_id
    else:
        if user_id is not None:
            query["user_id"] = user_id
        if library_id is not None:
            query["library_id"] = library_id
    return query


def get_report_scope(user, library_id):
    # Gives the list of library ids this staff user may make a report about.
    need_staff(user)
    if user.get_role() == ROLE_LIBRARIAN:
        return [pick_library_id(user, library_id)]
    if library_id is not None and library_id.strip() != "":
        find_library(library_id.strip())
        return [library_id.strip()]
    all_ids = []
    for doc in libraries_col.find().sort("library_id", ASCENDING):
        all_ids.append(doc["library_id"])
    return all_ids


def run_report(user, report_type, library_id, limit):
    # Builds the report and gives back (report object, rows). Used by the routes and by the CSV export.
    ids = get_report_scope(user, library_id)
    report = Report(report_type, ids)

    if report_type == REPORT_POPULAR:
        rows = report.get_popular_books(check_whole_number(limit, "Limit", 1))
    elif report_type == REPORT_OVERDUE:
        rows = report.get_overdue_books()
    elif report_type == REPORT_TRENDS:
        rows = report.get_borrowing_trends()
    elif report_type == REPORT_LIBRARY:
        if user.get_role() == ROLE_SUPERADMIN and (library_id is None or library_id.strip() == ""):
            raise AppError("library_id is required for a library summary", 400)
        rows = [report.get_library_summary(ids[0])]
    elif report_type == REPORT_PLATFORM:
        need_role(user, ROLE_SUPERADMIN)
        rows = report.get_platform_summary()["libraries"]
    else:
        raise AppError("Unknown report type. Use one of: " + ", ".join(ALL_REPORT_TYPES), 400)
    return report, rows


def record_to_dict(doc):
    # Safe copy of a report record for API answers.
    data = dict(doc)
    data.pop("_id", None)
    data["generated_date"] = date_text(data["generated_date"])
    return data

# 18. ROUTES - AUTHENTICATION

@app.post("/auth/setup-superadmin")
def setup_superadmin(data: SetupSuperAdminRequest):
    if SETUP_KEY is None or SETUP_KEY.strip() == "":
        raise AppError("SuperAdmin setup is disabled", 403)
    if not hmac.compare_digest(data.setup_key.encode("utf-8"), SETUP_KEY.encode("utf-8")):
        raise AppError("Invalid setup key", 403)
    if users_col.find_one({"role": ROLE_SUPERADMIN}) is not None:
        raise AppError("A SuperAdmin already exists. Setup can be used only once.", 403)

    admin = SuperAdmin(get_next_id(PREFIX_USER), clean_text(data.name, "Name"), check_email(data.email),
                       "", make_password_hash(data.password), STATUS_ACTIVE, 0, get_next_id(PREFIX_ADMIN))
    admin.save_new()
    log_activity(admin.get_user_id(), "-", "SUPERADMIN_CREATED", "first SuperAdmin created")
    return {"message": "SuperAdmin created successfully", "data": admin.to_dict()}


@app.post("/auth/register/student")
def register_student(data: StudentRegisterRequest):
    email = check_email(data.email)
    if not email.endswith(STUDENT_EMAIL_ENDING):
        raise AppError("Students must register with an institutional " + STUDENT_EMAIL_ENDING + " email", 400)

    library = find_library(data.library_id.strip())
    if not library.is_active():
        raise AppError("This library is not active", 400)
    if library.get_library_type() != LIBRARY_TYPE_EDUCATIONAL:
        raise AppError("Students can join only educational libraries", 400)

    student = Student(get_next_id(PREFIX_USER), clean_text(data.name, "Name"), email,
                      clean_phone(data.phone), make_password_hash(data.password), STATUS_ACTIVE, 0,
                      library.get_library_id(), clean_text(data.roll_number, "Roll number"),
                      clean_text(data.institution_name, "Institution name"))
    student.save_new()
    log_activity(student.get_user_id(), library.get_library_id(), "STUDENT_REGISTERED", "new student account")
    return {"message": "Student registered successfully", "data": student.to_dict()}


@app.post("/auth/register/member")
def register_member(data: MemberRegisterRequest):
    email = check_email(data.email)
    if not email.endswith(MEMBER_EMAIL_ENDING):
        raise AppError("Members must register with a Gmail address", 400)

    member = Member(get_next_id(PREFIX_USER), clean_text(data.name, "Name"), email,
                    clean_phone(data.phone), make_password_hash(data.password), STATUS_ACTIVE, 0,
                    get_next_id(PREFIX_MEMBER))
    member.save_new()
    log_activity(member.get_user_id(), "-", "MEMBER_REGISTERED", "new member account")
    return {"message": "Member registered successfully", "data": member.to_dict()}


@app.post("/auth/apply/librarian")
def apply_librarian(data: LibrarianApplyRequest):
    email = check_email(data.email)
    if not email.endswith(MEMBER_EMAIL_ENDING):
        raise AppError("Librarians must apply with a Gmail address", 400)

    # The library code must belong to a real, active library.
    library_code = clean_text(data.library_code, "Library code").upper()
    library_doc = libraries_col.find_one({"library_code": library_code})
    if library_doc is None:
        raise AppError("Invalid library code. Please ask your library for the correct code.", 400)
    library = make_library(library_doc)
    if not library.is_active():
        raise AppError("This library is not active right now", 400)

    # library_id stays None until the SuperAdmin approves.
    librarian = Librarian(get_next_id(PREFIX_USER), clean_text(data.name, "Name"), email,
                          clean_phone(data.phone), make_password_hash(data.password), STATUS_PENDING, 0,
                          None, clean_text(data.employee_id, "Employee ID"), library.get_library_id())
    librarian.save_new()
    log_activity(librarian.get_user_id(), library.get_library_id(), "LIBRARIAN_APPLIED",
                 "application is waiting for approval")
    return {"message": "Application submitted. Please wait for SuperAdmin approval.",
            "data": librarian.to_dict()}


@app.post("/auth/login")
def login(data: LoginRequest):
    doc = users_col.find_one({"email": data.email.strip().lower()})
    if doc is None:
        raise AppError("Incorrect email or password", 401)

    user = make_user(doc)
    user.login(data.password)
    token = create_token(user)
    log_activity(user.get_user_id(), library_of_user(user), "USER_LOGIN", "role " + user.get_role())
    return {"message": "Login successful",
            "data": {"token": token, "token_type": "bearer", "user": user.to_dict()}}


@app.post("/auth/logout")
def logout(current_user: User = Depends(get_current_user)):
    current_user.logout()
    current_user.save_changes()
    log_activity(current_user.get_user_id(), library_of_user(current_user), "USER_LOGOUT", "")
    return {"message": "Logged out successfully"}


# 19. ROUTES - PROFILE, INTERESTS AND USER MANAGEMENT


@app.get("/users/me")
def get_my_profile(current_user: User = Depends(get_current_user)):
    return {"data": current_user.to_dict()}


@app.put("/users/me")
def update_my_profile(data: ProfileUpdateRequest, current_user: User = Depends(get_current_user)):
    current_user.update_profile(data.name, data.phone)
    current_user.save_changes()
    return {"message": "Profile updated", "data": current_user.to_dict()}


@app.get("/categories")
def list_categories(current_user: User = Depends(get_current_user)):
    # Real categories from the books the user can see. A new user picks interests from this list.
    allowed_ids = []
    for library in current_user.get_accessible_libraries():
        allowed_ids.append(library.get_library_id())

    found = {}          # lower-case name -> first spelling we saw
    for category in books_col.distinct("category", {"library_id": {"$in": allowed_ids}, "status": BOOK_ACTIVE}):
        if category.lower() not in found:
            found[category.lower()] = category
    names = []
    for key in sorted(found.keys()):
        names.append(found[key])
    return {"data": names}


@app.put("/users/me/interests")
def save_my_interests(data: InterestsRequest, current_user: User = Depends(get_current_user)):
    need_reader(current_user)
    unique_interests = set()                       # a set removes repeated interests
    for item in data.interests:
        unique_interests.add(clean_text(item, "Interest").lower())
    interests = sorted(unique_interests)

    user_id = current_user.get_user_id()
    user_preferences_col.update_one(
        {"user_id": user_id},
        {"$set": {"user_id": user_id, "interests": interests, "updated_date": now_time()}},
        upsert=True)
    return {"message": "Interests saved", "data": interests}


@app.get("/users/me/interests")
def get_my_interests(current_user: User = Depends(get_current_user)):
    need_reader(current_user)
    return {"data": load_interests(current_user.get_user_id())}


@app.get("/users")
def list_users(role: str = None, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    query = {}
    if role is not None:
        query["role"] = role
    users = []
    for doc in users_col.find(query).sort("user_id", ASCENDING):
        users.append(make_user(doc).to_dict())
    return {"data": users}


@app.patch("/users/{user_id}/status")
def change_user_status(user_id: str, data: UserStatusRequest, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    if data.status != STATUS_ACTIVE and data.status != STATUS_INACTIVE:
        raise AppError("Status must be 'active' or 'inactive'", 400)
    if user_id == current_user.get_user_id():
        raise AppError("You cannot change your own status", 400)

    user = find_user(user_id)
    if user.get_role() == ROLE_SUPERADMIN:
        raise AppError("A SuperAdmin account cannot be changed here", 400)
    if user.get_role() == ROLE_LIBRARIAN and user.get_status() in [STATUS_PENDING, STATUS_REJECTED]:
        raise AppError("Use the approve or reject routes for librarian applications", 400)

    user.set_status(data.status)
    user.save_changes()
    log_activity(current_user.get_user_id(), library_of_user(user), "USER_STATUS_CHANGED",
                 user_id + " is now " + data.status)
    return {"message": "User status updated", "data": user.to_dict()}


# 20. ROUTES - LIBRARIES

@app.get("/public/libraries")
def list_public_libraries(library_type: str = None):
    # No login needed. The Student registration form uses ?library_type=educational
    query = {"status": STATUS_ACTIVE}
    if library_type is not None:
        query["library_type"] = library_type
    libraries = []
    for doc in libraries_col.find(query).sort("name", ASCENDING):
        libraries.append(make_library(doc).to_dict())
    return {"data": libraries}


@app.post("/libraries")
def create_library(data: LibraryCreateRequest, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    library = Library(get_next_id(PREFIX_LIBRARY), data.library_code, data.name, data.library_type,
                      data.street, data.city, data.phone, STATUS_ACTIVE)
    library.save_new()
    log_activity(current_user.get_user_id(), library.get_library_id(), "LIBRARY_CREATED", "")
    return {"message": "Library created", "data": library.to_dict()}


@app.get("/libraries")
def list_my_libraries(current_user: User = Depends(get_current_user)):
    # POLYMORPHISM: same call, different answer for each role.
    libraries = []
    for library in current_user.get_accessible_libraries():
        libraries.append(library.to_dict())
    return {"data": libraries}


@app.get("/libraries/{library_id}")
def get_library(library_id: str, include_books: bool = False, current_user: User = Depends(get_current_user)):
    if not current_user.can_access_library(library_id):
        raise AppError("You do not have access to this library", 403)

    library = find_library(library_id)
    show_librarians = current_user.get_role() == ROLE_SUPERADMIN
    if show_librarians:
        for doc in users_col.find({"role": ROLE_LIBRARIAN, "library_id": library_id}):
            library.add_librarian(make_user(doc))      # AGGREGATION in action
    if include_books:
        for doc in books_col.find({"library_id": library_id, "status": BOOK_ACTIVE}).sort("title", ASCENDING):
            library.add_book(make_book(doc))           # AGGREGATION in action
    return {"data": library.to_dict(show_librarians, include_books)}


@app.put("/libraries/{library_id}")
def update_library(library_id: str, data: LibraryUpdateRequest, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    library = find_library(library_id)
    library.update_details(data.name, data.library_type, data.street, data.city, data.phone)
    library.save_changes()
    log_activity(current_user.get_user_id(), library_id, "LIBRARY_UPDATED", "")
    return {"message": "Library updated", "data": library.to_dict()}


@app.post("/libraries/{library_id}/activate")
def activate_library(library_id: str, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    library = find_library(library_id)
    library.activate()
    library.save_changes()
    log_activity(current_user.get_user_id(), library_id, "LIBRARY_ACTIVATED", "")
    return {"message": "Library activated", "data": library.to_dict()}


@app.post("/libraries/{library_id}/deactivate")
def deactivate_library(library_id: str, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    library = find_library(library_id)
    library.deactivate()
    library.save_changes()
    log_activity(current_user.get_user_id(), library_id, "LIBRARY_DEACTIVATED", "")
    return {"message": "Library deactivated", "data": library.to_dict()}

# 21. ROUTES - LIBRARIAN MANAGEMENT (SuperAdmin only)

@app.get("/librarians")
def list_librarians(current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    librarians = []
    for doc in users_col.find({"role": ROLE_LIBRARIAN}).sort("user_id", ASCENDING):
        librarians.append(make_user(doc).to_dict())
    return {"data": librarians}


@app.get("/librarians/pending")
def list_pending_librarians(current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    librarians = []
    for doc in users_col.find({"role": ROLE_LIBRARIAN, "status": STATUS_PENDING}).sort("user_id", ASCENDING):
        librarians.append(make_user(doc).to_dict())
    return {"data": librarians}


@app.post("/librarians/{user_id}/approve")
def approve_librarian(user_id: str, data: ApproveLibrarianRequest = None,
                      current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    librarian = find_librarian(user_id)

    # Use the library chosen by the SuperAdmin. If none was chosen,
    # use the library the librarian applied for.
    chosen_id = None
    if data is not None and data.library_id is not None and data.library_id.strip() != "":
        chosen_id = data.library_id.strip()
    else:
        chosen_id = librarian.get_requested_library_id()
    if chosen_id is None:
        raise AppError("Please choose a library for this librarian", 400)

    library = find_library(chosen_id)
    if not library.is_active():
        raise AppError("This library is not active. Activate it first or choose another library.", 400)

    librarian.approve(library.get_library_id())
    librarian.save_changes()
    log_activity(current_user.get_user_id(), library.get_library_id(), "LIBRARIAN_APPROVED",
                 user_id + " assigned to " + library.get_library_id())
    return {"message": "Librarian approved and assigned to " + library.get_library_id(),
            "data": librarian.to_dict()}


@app.post("/librarians/{user_id}/reject")
def reject_librarian(user_id: str, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    librarian = find_librarian(user_id)
    librarian.reject()
    librarian.save_changes()
    log_activity(current_user.get_user_id(), "-", "LIBRARIAN_REJECTED", user_id)
    return {"message": "Librarian rejected", "data": librarian.to_dict()}


@app.put("/librarians/{user_id}/assignment")
def assign_librarian(user_id: str, data: AssignLibraryRequest, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    librarian = find_librarian(user_id)
    library = find_library(data.library_id.strip())
    if not library.is_active():
        raise AppError("This library is not active. Activate it first or choose another library.", 400)
    librarian.assign_library(library.get_library_id())
    librarian.save_changes()
    log_activity(current_user.get_user_id(), library.get_library_id(), "LIBRARIAN_ASSIGNED", user_id)
    return {"message": "Librarian assigned to library", "data": librarian.to_dict()}

# 22. ROUTES - LIBRARY POLICY, STUDENT BENEFITS, RECOMMENDATION SETTINGS

@app.put("/libraries/{library_id}/policy")
def save_library_policy(library_id: str, data: PolicyRequest, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    find_library(library_id)

    old_doc = library_policies_col.find_one({"library_id": library_id})
    if old_doc is None:
        policy_id = get_next_id(PREFIX_POLICY)
    else:
        policy_id = old_doc["policy_id"]

    policy = LibraryPolicy(policy_id, library_id, data.max_books, data.borrowing_days, data.fine_per_day,
                           data.reservation_allowed, data.renewal_allowed, data.max_renewals,
                           data.renewal_days, data.block_if_unpaid_fines)
    policy.save()
    log_activity(current_user.get_user_id(), library_id, "POLICY_SAVED", policy_id)
    return {"message": "Library policy saved", "data": policy.to_dict()}


@app.get("/libraries/{library_id}/policy")
def get_library_policy(library_id: str, current_user: User = Depends(get_current_user)):
    if not current_user.can_access_library(library_id):
        raise AppError("You do not have access to this library", 403)
    policy = load_policy(library_id)
    if policy is None:
        return {"message": "No policy saved for this library yet", "data": None}
    return {"data": policy.to_dict()}


@app.put("/student-benefits")
def save_student_benefits(data: BenefitsRequest, current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    benefits = StudentBenefits(data.is_active, data.free_renewal, data.extra_renewals,
                               data.reservation_benefit, data.require_no_unpaid_fines)
    benefits.save()
    log_activity(current_user.get_user_id(), "-", "STUDENT_BENEFITS_SAVED", "")
    return {"message": "Student benefits saved", "data": benefits.to_dict()}


@app.get("/student-benefits")
def get_student_benefits(current_user: User = Depends(get_current_user)):
    benefits = load_benefits()
    if benefits is None:
        return {"message": "No student benefits saved yet", "data": None}
    data = benefits.to_dict()
    if current_user.get_role() == ROLE_STUDENT:
        data["you_are_eligible"] = benefits.is_eligible(current_user.get_user_id())
    return {"data": data}


@app.put("/recommendation-settings")
def save_recommendation_settings(data: RecommendationSettingsRequest,
                                 current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    engine = RecommendationEngine(data.category_weight, data.history_weight,
                                  data.popularity_weight, data.availability_weight)
    engine.save()
    log_activity(current_user.get_user_id(), "-", "RECOMMENDATION_SETTINGS_SAVED", "")
    return {"message": "Recommendation settings saved", "data": engine.to_dict()}


@app.get("/recommendation-settings")
def get_recommendation_settings(current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    engine = load_engine()
    if engine is None:
        return {"message": "No recommendation settings saved yet", "data": None}
    return {"data": engine.to_dict()}


# 23. ROUTES - BOOKS AND COPIES

@app.post("/books")
def add_book(data: BookRequest, current_user: User = Depends(get_current_user)):
    library_id = pick_library_id(current_user, data.library_id)
    book = Book(get_next_id(PREFIX_BOOK), library_id, data.title, data.author, data.isbn,
                data.category, data.description, BOOK_ACTIVE)
    book.save_new()
    log_activity(current_user.get_user_id(), library_id, "BOOK_ADDED", book.get_book_id())
    return {"message": "Book added", "data": book.to_dict()}


@app.get("/books")
def search_books(q: str = None, category: str = None, library_id: str = None,
                 include_archived: bool = False, current_user: User = Depends(get_current_user)):
    # Only libraries this user may access are searched.
    allowed_ids = []
    for library in current_user.get_accessible_libraries():
        allowed_ids.append(library.get_library_id())
    if library_id is not None:
        if library_id not in allowed_ids:
            raise AppError("You do not have access to this library", 403)
        allowed_ids = [library_id]

    query = {"library_id": {"$in": allowed_ids}}

    if include_archived:
        if current_user.get_role() != ROLE_LIBRARIAN and current_user.get_role() != ROLE_SUPERADMIN:
            raise AppError("Only staff can see archived books", 403)
    else:
        query["status"] = BOOK_ACTIVE

    if category is not None and category.strip() != "":
        query["category"] = {"$regex": "^" + re.escape(category.strip()) + "$", "$options": "i"}

    if q is not None and q.strip() != "":
        word = re.escape(q.strip())
        query["$or"] = [
            {"title": {"$regex": word, "$options": "i"}},
            {"author": {"$regex": word, "$options": "i"}},
            {"isbn": {"$regex": word, "$options": "i"}}
        ]

    books = []
    for doc in books_col.find(query).sort("title", ASCENDING):
        books.append(make_book(doc).to_dict())
    return {"data": books}


@app.get("/books/{book_id}")
def get_book(book_id: str, current_user: User = Depends(get_current_user)):
    book = find_book(book_id)
    if not current_user.can_access_library(book.get_library_id()):
        raise AppError("You do not have access to this book", 403)

    show_copies = current_user.can_manage_library(book.get_library_id())
    if show_copies:
        book.load_copies()
    return {"data": book.to_dict(show_copies)}


@app.put("/books/{book_id}")
def update_book(book_id: str, data: BookUpdateRequest, current_user: User = Depends(get_current_user)):
    book = find_book(book_id)
    need_manager(current_user, book.get_library_id())
    book.update_details(data.title, data.author, data.isbn, data.category, data.description)
    book.save_changes()
    log_activity(current_user.get_user_id(), book.get_library_id(), "BOOK_UPDATED", book_id)
    return {"message": "Book updated", "data": book.to_dict()}


@app.post("/books/{book_id}/archive")
def archive_book(book_id: str, current_user: User = Depends(get_current_user)):
    # We never delete books. Archiving keeps all history.
    book = find_book(book_id)
    need_manager(current_user, book.get_library_id())
    book.archive()
    book.save_changes()
    log_activity(current_user.get_user_id(), book.get_library_id(), "BOOK_ARCHIVED", book_id)
    return {"message": "Book archived. Old loans and reservations are kept.", "data": book.to_dict()}


@app.post("/books/{book_id}/copies")
def add_copies(book_id: str, data: AddCopiesRequest, current_user: User = Depends(get_current_user)):
    book = find_book(book_id)
    need_manager(current_user, book.get_library_id())
    if len(data.copies) == 0:
        raise AppError("Please send at least one copy", 400)

    # First check ALL copies, then save. So we never save only half of the list.
    new_copies = []
    barcodes_seen = set()
    for item in data.copies:
        copy = book.add_copy(get_next_id(PREFIX_COPY), item.barcode, item.shelf_location)
        barcode = copy.get_barcode()
        if barcode in barcodes_seen:
            raise AppError("Barcode " + barcode + " is repeated in your list", 400)
        if book_copies_col.find_one({"library_id": book.get_library_id(), "barcode": barcode}) is not None:
            raise AppError("Barcode " + barcode + " already exists in this library", 409)
        barcodes_seen.add(barcode)
        new_copies.append(copy)

    saved = []
    for copy in new_copies:
        copy.save_new()
        saved.append(copy.to_dict())
    log_activity(current_user.get_user_id(), book.get_library_id(), "COPIES_ADDED",
                 str(len(saved)) + " copies for " + book_id)
    return {"message": str(len(saved)) + " copy(ies) added", "data": saved}


@app.get("/books/{book_id}/copies")
def list_copies(book_id: str, only_available: bool = False, current_user: User = Depends(get_current_user)):
    book = find_book(book_id)
    need_manager(current_user, book.get_library_id())
    query = {"book_id": book_id}
    if only_available:
        query["status"] = COPY_AVAILABLE
    copies = []
    for doc in book_copies_col.find(query).sort("copy_id", ASCENDING):
        copies.append(make_copy(doc).to_dict())
    return {"data": copies}


@app.patch("/copies/{copy_id}/status")
def change_copy_status(copy_id: str, data: CopyStatusRequest, current_user: User = Depends(get_current_user)):
    copy = make_copy(find_doc(book_copies_col, "copy_id", copy_id, "Copy"))
    need_manager(current_user, copy.get_library_id())
    copy.update_status(data.status.strip().lower())
    copy.save_changes()
    log_activity(current_user.get_user_id(), copy.get_library_id(), "COPY_STATUS_CHANGED",
                 copy_id + " is now " + copy.get_status())
    return {"message": "Copy status updated", "data": copy.to_dict()}


# 24. ROUTES - LOANS

@app.post("/loans")
def create_loan(data: LoanRequest, current_user: User = Depends(get_current_user)):
    role = current_user.get_role()

    if role == ROLE_STUDENT or role == ROLE_MEMBER:
        # A Student or Member borrows for himself.
        if data.user_id is not None and data.user_id.strip() != current_user.get_user_id():
            raise AppError("You can borrow only for yourself", 403)
        borrower = current_user
    else:
        # A Librarian or SuperAdmin issues a book to a user.
        if data.user_id is None or data.user_id.strip() == "":
            raise AppError("user_id is required when issuing a book", 400)
        borrower = find_user(data.user_id.strip())

    if borrower.get_role() != ROLE_STUDENT and borrower.get_role() != ROLE_MEMBER:
        raise AppError("Books can be issued only to Students and Members", 400)
    borrower.check_account_status()

    book = find_book(data.book_id.strip())
    if role == ROLE_LIBRARIAN or role == ROLE_SUPERADMIN:
        need_manager(current_user, book.get_library_id())

    copy_id = None
    if data.copy_id is not None and data.copy_id.strip() != "":
        copy_id = data.copy_id.strip()

    loan = issue_loan(borrower, book, copy_id)
    log_activity(current_user.get_user_id(), loan.get_library_id(), "BOOK_BORROWED",
                 loan.get_loan_id() + " for " + borrower.get_user_id())
    return {"message": "Book borrowed", "data": loan.to_dict()}


@app.get("/loans")
def list_loans(status: str = None, user_id: str = None, library_id: str = None,
               current_user: User = Depends(get_current_user)):
    query = make_scope_query(current_user, user_id, library_id)
    if status is not None:
        query["status"] = status
    loans = []
    for doc in loans_col.find(query).sort("loan_id", ASCENDING):
        loans.append(make_loan(doc).to_dict())
    return {"data": loans}


# This route must stay ABOVE /loans/{loan_id}
@app.get("/loans/overdue")
def list_overdue_loans(user_id: str = None, library_id: str = None,
                       current_user: User = Depends(get_current_user)):
    now = now_time()
    query = make_scope_query(current_user, user_id, library_id)
    query["status"] = LOAN_BORROWED
    query["due_date"] = {"$lt": now}

    loans = []
    for doc in loans_col.find(query).sort("due_date", ASCENDING):
        loan = make_loan(doc)
        item = loan.to_dict()
        item["estimated_fine"] = 0
        policy = load_policy(loan.get_library_id())
        if policy is not None:
            item["estimated_fine"] = policy.calculate_fine(loan.days_overdue(now))
        loans.append(item)
    return {"data": loans}


@app.get("/loans/{loan_id}")
def get_loan(loan_id: str, current_user: User = Depends(get_current_user)):
    doc = find_doc(loans_col, "loan_id", loan_id, "Loan")
    need_owner_or_manager(current_user, doc["user_id"], doc["library_id"])
    return {"data": make_loan(doc).to_dict()}


@app.post("/loans/{loan_id}/return")
def return_loan(loan_id: str, current_user: User = Depends(get_current_user)):
    doc = find_doc(loans_col, "loan_id", loan_id, "Loan")
    need_manager(current_user, doc["library_id"])

    loan = make_loan(doc)
    fine = process_return(loan)
    result = {"loan": loan.to_dict(), "fine": None}
    log_activity(current_user.get_user_id(), loan.get_library_id(), "BOOK_RETURNED", loan_id)
    if fine is not None:
        result["fine"] = fine.to_dict()
        log_activity(current_user.get_user_id(), loan.get_library_id(), "FINE_CREATED",
                     fine.get_fine_id() + " for loan " + loan_id)
    return {"message": "Book returned", "data": result}


@app.post("/loans/{loan_id}/renew")
def renew_my_loan(loan_id: str, current_user: User = Depends(get_current_user)):
    doc = find_doc(loans_col, "loan_id", loan_id, "Loan")
    need_owner_or_manager(current_user, doc["user_id"], doc["library_id"])

    loan = make_loan(doc)
    renew_loan(loan)
    log_activity(current_user.get_user_id(), loan.get_library_id(), "LOAN_RENEWED", loan_id)
    return {"message": "Loan renewed", "data": loan.to_dict()}


# 25. ROUTES - RESERVATIONS

@app.post("/reservations")
def reserve_book(data: ReservationRequest, current_user: User = Depends(get_current_user)):
    need_reader(current_user)
    book = find_book(data.book_id.strip())
    reservation = create_reservation(current_user, book)
    item = reservation.to_dict()
    item["queue_position"] = find_queue_position(reservation)
    log_activity(current_user.get_user_id(), reservation.get_library_id(), "RESERVATION_CREATED",
                 reservation.get_reservation_id())
    return {"message": "Book reserved", "data": item}


@app.get("/reservations")
def list_reservations(status: str = None, user_id: str = None, library_id: str = None,
                      current_user: User = Depends(get_current_user)):
    query = make_scope_query(current_user, user_id, library_id)
    if status is not None:
        query["status"] = status
    result = []
    for doc in reservations_col.find(query).sort("reservation_id", ASCENDING):
        reservation = make_reservation(doc)
        item = reservation.to_dict()
        item["queue_position"] = None
        if reservation.get_status() == RES_ACTIVE:
            item["queue_position"] = find_queue_position(reservation)
        result.append(item)
    return {"data": result}


@app.post("/reservations/{reservation_id}/cancel")
def cancel_reservation(reservation_id: str, current_user: User = Depends(get_current_user)):
    doc = find_doc(reservations_col, "reservation_id", reservation_id, "Reservation")
    need_owner_or_manager(current_user, doc["user_id"], doc["library_id"])
    reservation = make_reservation(doc)
    reservation.cancel()
    reservation.save_changes()
    log_activity(current_user.get_user_id(), reservation.get_library_id(), "RESERVATION_CANCELLED",
                 reservation_id)
    return {"message": "Reservation cancelled", "data": reservation.to_dict()}


@app.get("/books/{book_id}/queue")
def view_reservation_queue(book_id: str, current_user: User = Depends(get_current_user)):
    book = find_book(book_id)
    need_manager(current_user, book.get_library_id())
    queue = []
    position = 1
    for reservation in get_queue(book_id):
        item = reservation.to_dict()
        item["queue_position"] = position
        queue.append(item)
        position = position + 1
    return {"data": queue}


# 26. ROUTES - FINES, PAYMENTS AND RECEIPTS

@app.get("/fines")
def list_fines(status: str = None, user_id: str = None, library_id: str = None,
               current_user: User = Depends(get_current_user)):
    query = make_scope_query(current_user, user_id, library_id)
    if status is not None:
        query["status"] = status
    fines = []
    total_outstanding = 0
    for doc in fines_col.find(query).sort("fine_id", ASCENDING):
        fine = make_fine(doc)
        fines.append(fine.to_dict())
        total_outstanding = total_outstanding + fine.get_outstanding()
    return {"data": fines, "total_outstanding": round(total_outstanding, 2)}


@app.get("/fines/{fine_id}")
def get_fine(fine_id: str, current_user: User = Depends(get_current_user)):
    doc = find_doc(fines_col, "fine_id", fine_id, "Fine")
    need_owner_or_manager(current_user, doc["user_id"], doc["library_id"])
    return {"data": make_fine(doc).to_dict()}


@app.post("/fines/{fine_id}/payments")
def pay_fine(fine_id: str, data: PaymentRequest, current_user: User = Depends(get_current_user)):
    # Only the Librarian of that library records a payment.
    need_role(current_user, ROLE_LIBRARIAN)
    fine = make_fine(find_doc(fines_col, "fine_id", fine_id, "Fine"))
    need_manager(current_user, fine.get_library_id())

    payment = record_payment(fine, current_user, data.amount, data.method)
    log_activity(current_user.get_user_id(), fine.get_library_id(), "FINE_PAID",
                 payment.get_payment_id() + " for " + fine_id)
    return {"message": "Payment recorded",
            "data": {"payment": payment.to_dict(), "fine": fine.to_dict(),
                     "receipt_url": "/payments/" + payment.get_payment_id() + "/receipt"}}


@app.get("/payments")
def list_payments(user_id: str = None, library_id: str = None, current_user: User = Depends(get_current_user)):
    query = make_scope_query(current_user, user_id, library_id)
    payments = []
    for doc in payments_col.find(query).sort("payment_id", ASCENDING):
        doc["payment_date"] = date_text(doc["payment_date"])
        doc.pop("_id", None)
        payments.append(doc)
    return {"data": payments}


@app.get("/payments/{payment_id}/receipt", response_class=HTMLResponse)
def get_receipt(payment_id: str, current_user: User = Depends(get_current_user)):
    payment = find_doc(payments_col, "payment_id", payment_id, "Payment")
    need_owner_or_manager(current_user, payment["user_id"], payment["library_id"])

    fine = fines_col.find_one({"fine_id": payment["fine_id"]})
    user = users_col.find_one({"user_id": payment["user_id"]})
    library = libraries_col.find_one({"library_id": payment["library_id"]})
    librarian = users_col.find_one({"user_id": payment["librarian_id"]})
    loan = None
    book = None
    if fine is not None:
        loan = loans_col.find_one({"loan_id": fine["loan_id"]})
    if loan is not None:
        book = books_col.find_one({"book_id": loan["book_id"]})

    receipt = Receipt(payment, fine, user, library, librarian, loan, book)
    return HTMLResponse(content=receipt.to_html())


@app.get("/payments/{payment_id}")
def get_payment(payment_id: str, current_user: User = Depends(get_current_user)):
    payment = find_doc(payments_col, "payment_id", payment_id, "Payment")
    need_owner_or_manager(current_user, payment["user_id"], payment["library_id"])
    payment["payment_date"] = date_text(payment["payment_date"])
    payment.pop("_id", None)
    return {"data": payment}


# 27. ROUTES - RECOMMENDATIONS 

@app.get("/recommendations")
def get_recommendations(limit: int = 10, current_user: User = Depends(get_current_user)):
    need_reader(current_user)
    check_whole_number(limit, "Limit", 1)
    engine = load_engine()
    if engine is None:
        raise AppError("The SuperAdmin must save the recommendation settings first.", 400)
    books = engine.recommend_books(current_user, limit)
    return {"data": books}

# 28. ROUTES - REPORTS, CSV FILES AND ACTIVITY LOG (Phase 3)

@app.get("/reports/popular-books")
def report_popular_books(library_id: str = None, limit: int = 10, current_user: User = Depends(get_current_user)):
    report, rows = run_report(current_user, REPORT_POPULAR, library_id, limit)
    return {"data": rows}


@app.get("/reports/overdue-books")
def report_overdue_books(library_id: str = None, current_user: User = Depends(get_current_user)):
    report, rows = run_report(current_user, REPORT_OVERDUE, library_id, None)
    return {"data": rows}


@app.get("/reports/borrowing-trends")
def report_borrowing_trends(library_id: str = None, current_user: User = Depends(get_current_user)):
    report, rows = run_report(current_user, REPORT_TRENDS, library_id, None)
    return {"data": rows}


@app.get("/reports/library-summary")
def report_library_summary(library_id: str = None, current_user: User = Depends(get_current_user)):
    report, rows = run_report(current_user, REPORT_LIBRARY, library_id, None)
    return {"data": rows[0]}


@app.get("/reports/platform-summary")
def report_platform_summary(current_user: User = Depends(get_current_user)):
    need_role(current_user, ROLE_SUPERADMIN)
    ids = get_report_scope(current_user, None)
    report = Report(REPORT_PLATFORM, ids)
    return {"data": report.get_platform_summary()}


@app.post("/reports/export")
def export_report_to_csv(data: ReportExportRequest, current_user: User = Depends(get_current_user)):
    report_type = data.report_type.strip()
    limit = data.limit
    if limit is None:
        limit = 10                  # only the size of the "popular books" list, not a business rule

    report, rows = run_report(current_user, report_type, data.library_id, limit)

    # Which library does this file belong to? (a Librarian can only see files of his own library)
    if current_user.get_role() == ROLE_LIBRARIAN:
        scope_id = current_user.get_library_id()
    elif data.library_id is not None and data.library_id.strip() != "":
        scope_id = data.library_id.strip()
    else:
        scope_id = "ALL"

    file_name = report.export_to_csv(rows, scope_id)
    report_id = report.save_record(file_name, scope_id, current_user.get_user_id())
    log_activity(current_user.get_user_id(), scope_id, "REPORT_EXPORTED", report_id + " " + report_type)
    return {"message": "Report exported to CSV",
            "data": {"report_id": report_id, "file_name": file_name, "rows": len(rows)}}


@app.get("/reports/files")
def list_report_files(current_user: User = Depends(get_current_user)):
    need_staff(current_user)
    query = {}
    if current_user.get_role() == ROLE_LIBRARIAN:
        query["library_id"] = pick_library_id(current_user, None)
    files = []
    for doc in reports_col.find(query).sort("report_id", ASCENDING):
        files.append(record_to_dict(doc))
    return {"data": files}


@app.get("/reports/files/{report_id}")
def read_report_file(report_id: str, current_user: User = Depends(get_current_user)):
    need_staff(current_user)
    doc = find_doc(reports_col, "report_id", report_id, "Report file")
    if current_user.get_role() == ROLE_LIBRARIAN:
        if doc["library_id"] != pick_library_id(current_user, None):
            raise AppError("You do not have access to this report file", 403)

    report = Report(doc["report_type"], [])
    rows = report.read_csv(doc["file_name"])         # the file name comes from our database, not from the user
    return {"data": {"report": record_to_dict(doc), "rows": rows}}


@app.get("/logs")
def read_activity_logs(max_lines: int = 100, current_user: User = Depends(get_current_user)):
    need_staff(current_user)
    check_whole_number(max_lines, "max_lines", 1)
    library_id = None
    if current_user.get_role() == ROLE_LIBRARIAN:
        library_id = pick_library_id(current_user, None)     # a Librarian reads only his library lines
    lines = activity_logger.read_logs(library_id, max_lines)
    return {"data": lines}