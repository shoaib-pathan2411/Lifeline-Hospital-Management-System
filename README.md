LifeLine Hospital Management System

A full-stack Hospital Management System built with Django REST Framework, MySQL, and React.js (Vite). It handles end-to-end hospital operations—departments, doctors, patients, conflict-free appointment scheduling, atomic pharmacy inventory & prescriptions, snapshotted billing with split payments, JWT authentication, role-based access control (RBAC), and interactive revenue analytics.


Key Engineering Highlights

Atomic Inventory & Financial Transactions:** Uses transaction.atomic() and select_for_update() (with sorted PK locking) to prevent pharmacy stock race conditions and bill overpayment.
Strict Domain Workflows:** Enforces an appointment state machine (pending → confirme completed / cancelled), double-booking prevention for both doctors and patients, and on_delete=PROTECT guards against orphaned clinical/financial records.
Invoice Price Snapshotting & Split Payments:** Snapshots consultation fees and prescription medicine costs at billing time so future price changes never alter historical invoices, while supporting partial/multi-method payments (Cash, UPI, Card, Net Banking, Insurance).
Query Optimization:** Uses select_related, prefetch_related, ORM annotate/aggregate, and separate merged queries in analytics to eliminate N+1 queries and SQL join fan-out.
JWT Security & RBAC:** Powered by SimpleJWT with automatic refresh-token rotation, logout blacklisting, four distinct roles (Admin, Doctor, Receptionist, Patient), and interactive OpenAPI/Swagger documentation (/api/docs/).

---

# Tech Stack

*Backend*  Python, Django 5.2 LTS, Django REST Framework, django-filter, djangorestframework-simplejwt, drf-spectacular 
*Database*MySQL 8.0 (mysqlclient) 
*Frontend* React.js, Vite, React Router, Axios (with JWT auto-refresh interceptor), Recharts, Lucide Icons 

# Project Structure

lifeline-hospital/
├── backend/
│   ├── config/          # Django settings, root URLs, health check & Swagger docs
│   ├── accounts/        # UserProfile, JWT auth, RBAC permissions, user management
│   ├── hospital/        # Department, Doctor, Patient models & generic DRF APIs
│   ├── appointments/    # Scheduling, double-booking guard, status transitions
│   ├── pharmacy/        # Medicine inventory, low-stock alerts, nested Prescriptions
│   ├── billing/         # Snapshotted Bills & immutable Payment ledger
│   ├── dashboard/       # Aggregated KPI summary & date-filtered Reports analytics
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/         # Axios instance with Bearer token & silent refresh
    │   ├── components/  # Layout sidebar, ProtectedRoute, Modal, Pagination
    │   ├── context/     # AuthContext session management
    │   ├── pages/       # Dashboard, Patients, Doctors, Departments, Appointments, Pharmacy, Billing, Reports, Users, Profile, Login
    │   └── utils/       # Centralized DRF error formatting
    ├── .env.example
    └── package.json


Core API Endpoints
Docs & Health: GET /api/health/ · GET /api/docs/

Auth & Users: POST /api/auth/login/ · POST /api/auth/register/ · POST /api/auth/token/refresh/ · POST /api/auth/logout/ · GET/PATCH /api/auth/profile/ · POST /api/auth/change-password/ · /api/users/

Hospital: /api/departments/ · /api/doctors/ · /api/patients/

Appointments: /api/appointments/ · GET /api/appointments/today/ · PATCH /api/appointments/<id>/status/

Pharmacy: /api/medicines/ · GET /api/medicines/low-stock/ · /api/prescriptions/

Billing: /api/bills/ · /api/payments/

Analytics: GET /api/dashboard/summary/ · GET /api/reports/overview/?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD

Local Setup
1. Create MySQL Database
    CREATE DATABASE lifeline_hospital_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

2. Run Backend (Django + DRF)
    cd backend
    python -m venv venv
    venv\Scripts\activate            # macOS/Linux: source venv/bin/activate
    pip install -r requirements.txt
    copy .env.example .env           # Update DB credentials & SECRET_KEY
    python manage.py migrate
    python manage.py createsuperuser
    python manage.py runserver

API docs available at http://127.0.0.1:8000/api/docs/.

3. Run Frontend (React + Vite)
    cd frontend
    npm install
    copy .env.example .env
    npm run dev

App runs at http://localhost:5173.


## Application Screenshots

### 1. Login Page
![Login Page](screenshots/login.PNG)

### 2. Dashboard
![Dashboard](screenshots/dashboard1.PNG)