# SewaLanka — Government Mobile Service Coordination Platform

SewaLanka is a **Government Mobile Service Coordination Platform** that connects citizens with relevant government services through AI-powered request classification and coordinated mobile government service events.

Citizens can describe their requirements in **Sinhala, Tamil, or English** (via text or voice/audio) without needing to know which government department or service handles their request. An AI classification pipeline powered by Google Gemini identifies the relevant government service, enabling administrators to organize mobile service events based on actual citizen demand and coordinate service officers.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Key Features](#3-key-features)
4. [How the System Works](#4-how-the-system-works)
5. [User Roles and Permissions](#5-user-roles-and-permissions)
6. [Technology Stack](#6-technology-stack)
7. [System Architecture](#7-system-architecture)
8. [Project Folder Structure](#8-project-folder-structure)
9. [Database Schema](#9-database-schema)
10. [Authentication and Authorization](#10-authentication-and-authorization)
11. [AI Integration and Request Classification](#11-ai-integration-and-request-classification)
12. [API Documentation](#12-api-documentation)
13. [Frontend Architecture](#13-frontend-architecture)
14. [Backend Architecture](#14-backend-architecture)
15. [Environment Variables and Configuration](#15-environment-variables-and-configuration)
16. [Installation and Setup Instructions](#16-installation-and-setup-instructions)
17. [Running the Application Locally](#17-running-the-application-locally)
18. [Development Guidelines](#18-development-guidelines)
19. [Current Implementation Status](#19-current-implementation-status)
20. [Future Improvements](#20-future-improvements)
21. [Instructions for AI Coding Agents](#instructions-for-ai-coding-agents)

---

## 1. Project Overview

SewaLanka bridges the gap between citizens and government departments by:
- Allowing citizens to submit service requests in **Sinhala (`si`)**, **Tamil (`ta`)**, or **English (`en`)** using text or audio recordings.
- Using **Google Gemini** (`google-genai`) to transcribe audio, detect language, and classify each request to a registered government service.
- Enabling **Administrators** to create mobile service events, monitor citizen demand, view service officer availability, and coordinate event logistics.
- Enabling **Service Officers** (government departments) to manage their availability calendars, accept or reject mobile event invitations, view assigned citizen requests, update request statuses, and generate AI-assisted summaries of incoming requests.

---

## 2. Problem Statement

Citizens—especially in rural or underserved areas—often struggle to:
- Identify which government department or service handles a specific administrative need.
- Communicate their needs across language barriers (Sinhala, Tamil, English).
- Access government services without traveling long distances to central offices.

Meanwhile, government administrators lack real-time, structured demand data to decide **which services** to bring to **which locations** during mobile service outreach events, and departments lack a unified way to coordinate staff availability and language coverage (Sinhala/Tamil-speaking officers).

---

## 3. Key Features

### Citizen Portal
- **Multilingual & Multimodal Request Submission**: Submit requests in Sinhala, Tamil, or English via text or audio upload (`audio/mpeg`, `audio/wav`, `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/aac`, `audio/flac`, `audio/x-m4a`, up to 20 MB).
- **AI Request Preview & Classification**: AI understands and classifies citizen requests  assigns the resonsible public service  .
- **Request Tracking**: View submitted requests, their assigned service, and current status; delete pending requests.
- **Event Announcements**: Receive and mark as read localized announcements for mobile service events.
- **Event Feedback**: Submit 1–5 star ratings and comments for mobile events (one feedback entry per citizen per event).
- **Profile Management**: Register and update citizen profile details (full name, phone, preferred language, location, district).

### Administrator Portal
- **Mobile Event Management**: Create, list, view, and delete mobile service events with target location, district, venue, and submission deadlines.
- **Demand & Service Overview**: View aggregated service summaries and citizen requests across the platform.
- **Availability Visibility**: View all service availability slots and event-specific service availability.
- **Feedback Monitoring**: Review citizen feedback across events.

### Service Officer (Department) Portal
- **Event Invitations**: View invited mobile events and accept or reject participation.
- **Availability Calendar**: View, batch-create, and replace service availability time slots.
- **Request Management**: View citizen requests assigned to the service (optionally filtered by district) and update request statuses.
- **AI Request Summarization**: Generate an AI-powered overview and ranked list of top recurring request topics for the service.
- **Service Profile & Announcements**: Update service profile details (Sinhala/Tamil officer availability, contact info) and view event announcements.

---

## 4. How the System Works

1. **Authentication**: Users sign up or sign in via Supabase Auth on the frontend, receiving a JWT access token and refresh token stored in `sessionStorage`.
2. **Citizen Registration**: New citizens complete their profile via `POST /api/users/register`, which creates a record in the `users` table with `role = 'citizen'`.
3. **Request Submission**:
   - A citizen submits a text message and/or audio file via `POST /api/citizen/request/preview` (to preview classification) or `POST /api/citizen/request`.
   - The backend sends the input and the list of active services to Gemini (`classify_request`), which returns `input_type`, `input_language`, `request_text` (original or transcribed), and `service_name`.
   - The request is persisted in `citizen_requests` with `assigned_service_id` resolved from `service_name`.
4. **Event Coordination**:
   - Admins create mobile events (`POST /api/admin/events`) with a `submission_deadline`.
   - A background scheduler (`run_event_scheduler` in `Backend/src/backend/services/event_scheduler.py`) runs during the FastAPI lifespan to process event scheduling states.
   - Service officers set their availability (`PUT /api/service/availability`) and accept/reject event invitations (`POST /api/service/events/{event_id}/accept` or `/reject`).
5. **Announcements & Feedback**:
   - Citizens view event announcements (`GET /api/citizen/announcements`) and mark them read (`PATCH /api/citizen/announcements/{announcement_id}/read`).
   - Citizens submit feedback after events (`POST /api/citizen/feedback`).

---

## 5. User Roles and Permissions

Role-based access control is enforced in `Backend/src/backend/shared/user/dependencies.py` via `require_roles(*allowed_roles)` against `UserRole` (`Backend/src/backend/shared/user/enum.py`):

| Role (`users.role`) | Frontend Route(s) | Permissions |
|---|---|---|
| `citizen` | `/citizen` | Register/update own profile, preview/create/view/delete own requests, view/mark-read own announcements, submit event feedback. |
| `service` (`SERVICE_OFFICER`) | `/service`, `/admin` | View/accept/reject invited events, manage own service profile & availability calendar, view assigned requests, update request status, generate AI request summaries, view service announcements. |
| `admin` | `/admin` | Create/view/delete mobile events, view all requests, view service summaries, view all/event service availability, view citizen feedback. |

---

## 6. Technology Stack

### Backend
- **Language**: Python `>=3.13`
- **Framework**: FastAPI (`fastapi[standard]`)
- **Database & ORM**: PostgreSQL (hosted on Supabase) via SQLAlchemy 2 (`sqlalchemy[asyncio]`), `asyncpg`, and `psycopg[binary]`
- **Authentication**: Supabase Auth (`supabase`)
- **AI**: Google GenAI SDK (`google-genai`), defaulting to `gemini-2.5-flash`
- **Package Manager**: `uv` (`pyproject.toml` + `uv.lock`)

### Frontend
- **Framework**: React `18.3.1`
- **Build Tool**: Vite `5.4.11` (`@vitejs/plugin-react`)
- **Icons**: `lucide-react`
- **State & i18n**: React Context (`AppContext.jsx`), custom i18n (`src/i18n/translations.js`, `src/i18n/messages.js`) supporting English, Sinhala, and Tamil.
- **Auth & API**: Native `fetch` against FastAPI backend and Supabase Auth REST API (`/auth/v1/token`).

---

## 7. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Frontend (React + Vite)                     │
│  Home / LoginPage / CitizenPortal / DepartmentPortal / Admin    │
│  AppContext (state) + api.js (fetch + token refresh)            │
└───────────────┬───────────────────────────────┬─────────────────┘
                │ HTTPS / REST (Bearer JWT)     │ Supabase Auth REST
                ▼                               ▼
┌───────────────────────────────┐     ┌───────────────────────────┐
│   Backend (FastAPI, Python)   │────▶│      Supabase Auth        │
│  - Routers (admin, citizen,   │     │   (JWT verification)      │
│    service, user)             │     └───────────────────────────┘
│  - Services (business logic)  │
│  - Repositories (SQLAlchemy)  │────▶┌───────────────────────────┐
│  - Background Event Scheduler │     │  PostgreSQL (Supabase)    │
│  - Gemini AI Module           │     │  8 Relational Tables      │
└───────────────┬───────────────┘     └───────────────────────────┘
                │
                ▼
┌───────────────────────────────┐
│   Google Gemini API           │
│   (gemini-2.5-flash)          │
│   - Request classification    │
│   - Audio transcription       │
│   - Announcements & summaries │
└───────────────────────────────┘
```

---

## 8. Project Folder Structure

```text
GDG-Hackathon/
├── Backend/
│   ├── audio_uploads/                  # Local directory for audio uploads
│   ├── migrations/                     # Database migration files
│   ├── pyproject.toml                  # Python dependencies & project metadata
│   ├── uv.lock                         # Locked dependency versions
│   └── src/backend/
│       ├── __init__.py
│       ├── main.py                     # FastAPI app, CORS, lifespan scheduler, router mounting
│       ├── admin/                      # Admin router, schemas, service, repositories
│       ├── citizen/                    # Citizen & announcement & feedback routers, services, repos
│       ├── database/
│       │   ├── database.py             # Async SQLAlchemy engine & get_db dependency
│       │   └── supabase.py             # Supabase client initialization
│       ├── gemini/
│       │   ├── gemini.py               # Gemini AI functions (classify, announce, summarize)
│       │   └── llm_schema.py           # Pydantic structured output schemas for Gemini
│       ├── models/                     # SQLAlchemy ORM models (8 tables + Base)
│       ├── services/                   # Service officer router, schemas, service, repo, schedulers
│       └── shared/
│           ├── schemas/                # Shared Pydantic schemas & enums
│           └── user/                   # User router, auth dependencies, role enum, service, repo
└── Frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── public/
    └── src/
        ├── App.jsx                     # Role-based view router
        ├── main.jsx                    # React entry point
        ├── assets/                     # Images & emblems
        ├── components/
        │   ├── admin/                  # AdminPortal, AdminSummary, DepartmentsTable, etc.
        │   ├── auth/                   # LoginPage, SignInForm, SignUpForm, ForgotPasswordForm
        │   ├── citizen/                # CitizenPortal, CitizenChat, CitizenRequests, CitizenProfile, EventsNearMe
        │   ├── common/                 # Header, SidebarShell, CalendarGrid, Toast, ThemeToggle, LanguageSwitcher
        │   ├── department/             # DepartmentPortal, DeptOverview, DeptEvents, DeptRequests, DeptAnnouncements
        │   └── home/                   # Home landing page
        ├── context/AppContext.jsx      # Global application & auth state
        ├── data/                       # Static department & holiday data
        ├── i18n/                       # Multilingual translations & messages (en, si, ta)
        ├── styles/styles.css           # Global styles
        └── utils/                      # api.js, ai.js, helpers.js, planning.js, store.js
```

---

## 9. Database Schema

All models inherit from `Base` (`Backend/src/backend/models/base.py`) and target PostgreSQL:

| Table | Primary Key | Key Columns & Constraints |
|---|---|---|
| `users` | `id` (UUID) | `full_name` (Text, NOT NULL), `phone` (Text, UNIQUE), `role` (`CHECK role IN ('admin', 'citizen', 'service')`), `preferred_language`, `location`, `district`, `is_active` (default `true`), `created_at`. |
| `services` | `service_id` (UUID) | `user_id` (FK → `users.id`, UNIQUE), `service_name` (NOT NULL), `description`, `contact_phone`, `contact_email`, `has_sinhala_officers` (Boolean), `has_tamil_officers` (Boolean), `is_active` (default `true`). |
| `citizen_requests` | `request_id` (UUID) | `event_id` (FK → `mobile_events.event_id`, `ON DELETE SET NULL`, nullable), `citizen_id` (FK → `users.id`), `assigned_service_id` (FK → `services.service_id`, nullable), `input_type`, `input_language`, `request_text`, `status`, `submitted_at`, `completed_at` (`CHECK completed_at IS NULL OR completed_at >= submitted_at`). Indexes on `event_id`, `citizen_id`, and partial index on `(event_id, assigned_service_id)`. |
| `mobile_events` | `event_id` (UUID) | `created_by_user_id` (FK → `users.id`), `event_name`, `target_location`, `target_district`, `submission_deadline`, `availability_search_after`, `venue`, `start_datetime`, `end_datetime` (`CHECK end_datetime > start_datetime`), `status` (default `'draft'`), `scheduling_status` (default `'collecting_requests'`), `demand_analysis`, `created_at`. Index on `submission_deadline`. |
| `event_services` | `(event_id, service_id)` | Composite PK (`event_id` FK → `mobile_events.event_id` `ON DELETE CASCADE`, `service_id` FK → `services.service_id`), `expected_request_count` (`>= 0`), `required_staff_count` (`>= 0`), `sinhala_officer_required`, `tamil_officer_required`, `confirmation_status`, `invited_at`, `responded_at`. Index on `service_id`. |
| `service_availability` | `availability_id` (UUID) | `service_id` (FK → `services.service_id`), `start_datetime`, `end_datetime` (`CHECK end_datetime > start_datetime`), `availability_status`. Index on `service_id`. |
| `event_announcements` | `announcement_id` (UUID) | `event_id` (FK → `mobile_events.event_id` `ON DELETE CASCADE`), `citizen_id` (FK → `users.id` `ON DELETE CASCADE`, nullable), `announcement_type`, `language`, `content`, `status`, `created_at`, `published_at`, `read_at`. Indexes on `event_id` and `(citizen_id, event_id, status)`. |
| `citizen_feedback` | `feedback_id` (UUID) | `event_id` (FK → `mobile_events.event_id` `ON DELETE CASCADE`), `citizen_id` (FK → `users.id`), `rating` (`CHECK rating BETWEEN 1 AND 5`), `comments`, `submitted_at`. Unique constraint `uq_feedback_event_citizen` on `(event_id, citizen_id)`. Index on `citizen_id`. |

---

## 10. Authentication and Authorization

1. **Token Issuance**: The frontend authenticates users via Supabase Auth (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) and stores `gr_access_token` and `gr_refresh_token` in `sessionStorage` (`Frontend/src/utils/api.js`).
2. **Token Refresh**: When an access token expires, `api.js` automatically calls `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token` using a single in-flight promise (`refreshInFlight`) to avoid concurrent refresh races.
3. **Backend Verification**:
   - `get_authenticated_auth_user` extracts the `HTTPBearer` token and validates it via `supabase.auth.get_user(token)`.
   - `get_current_user` looks up the user in PostgreSQL (`users.id == UUID(auth_user.id)`).
   - `require_roles(*allowed_roles)` verifies `user.role` against `UserRole` (`admin`, `citizen`, `service`), returning `403 Insufficient permissions` otherwise.

---

## 11. AI Integration and Request Classification

All AI operations live in `Backend/src/backend/gemini/gemini.py` using `google.genai.Client` (`GEMINI_API_KEY`) and `GEMINI_MODEL` (defaulting to `gemini-2.5-flash`) with `temperature=0` and structured JSON output (`response_mime_type="application/json"`):

1. **`classify_request`**:
   - Accepts `message` (text), `audio_bytes` + `mime_type` (up to 20 MB inline), `input_type`, and the list of active `services`.
   - Returns `RequestClassification` (`input_type`: `text | audio | multimodal`, `input_language`: ISO 639-1 code such as `si`, `ta`, `en`, `request_text`: original text or transcription, `service_name`: exact match from the supplied service list or `null`).
2. **`generate_event_announcement`**:
   - Generates concise, factual, third-person announcements in the requested language (`EventAnnouncementContent`) for `event_created` or `event_confirmed` stages.
3. **Service Request Summarization**:
   - Uses `ServiceRequestSummaryContent` (`overview` and `top_request_topics`) to summarize incoming requests for a service officer.

---

## 12. API Documentation

### Users (`/api/users`)
- `POST /api/users/register` — Register citizen profile (`201 Created`, authenticated user).
- `GET /api/users/me` — Get current user profile.
- `PATCH /api/users/me` — Update current user profile.

### Citizen Requests, Feedback & Announcements
- `POST /api/citizen/request/preview` — Preview AI classification for `message` and/or `audio` (`multipart/form-data`, `citizen` role).
- `POST /api/citizen/request` — Submit and classify a citizen request (`201 Created`, `multipart/form-data`, `citizen` role).
- `GET /api/citizen/request` — List current citizen's requests (`citizen` role).
- `GET /api/citizen/request/{request_id}` — Get a specific request (`citizen` role).
- `DELETE /api/citizen/request/{request_id}` — Delete a request (`204 No Content`, `citizen` role).
- `POST /api/citizen/feedback` — Submit event feedback (`201 Created`, `citizen` role).
- `GET /api/citizen/announcements` — List citizen's event announcements (`citizen` role).
- `PATCH /api/citizen/announcements/{announcement_id}/read` — Mark an announcement as read (`citizen` role).

### Admin (`/api/admin`) — Requires `admin` role
- `POST /api/admin/events` — Create a mobile event (`201 Created`).
- `GET /api/admin/events` — List all mobile events.
- `GET /api/admin/events/{event_id}` — Get a specific mobile event.
- `DELETE /api/admin/events/{event_id}` — Delete a mobile event (`204 No Content`).
- `GET /api/admin/services` — List service summaries.
- `GET /api/admin/services/availability` — List availability across all services.
- `GET /api/admin/events/{event_id}/availability` — List service availability for a specific event.
- `GET /api/admin/requests` — List all citizen requests.
- `GET /api/admin/requests/{request_id}` — Get a specific citizen request.
- `GET /api/admin/feedback` — List all citizen feedback.

### Service Officer (`/api/service`) — Requires `service` role
- `GET /api/service/events` — List events for the service.
- `GET /api/service/events/{event_id}` — Get a specific event for the service.
- `POST /api/service/events/{event_id}/accept` — Accept event invitation (`204 No Content`).
- `POST /api/service/events/{event_id}/reject` — Reject event invitation (`204 No Content`).
- `GET /api/service/requests` — List assigned citizen requests (optional `?district=` query).
- `PATCH /api/service/requests/{request_id}/status` — Update request status.
- `POST /api/service/requests/summary` — Generate AI summary of assigned requests (optional `?district=` query).
- `PATCH /api/service/profile` — Update service profile.
- `GET /api/service/announcements` — List service announcements.
- `GET /api/service/announcements/{announcement_id}` — Get a specific announcement.
- `GET /api/service/availability` — List service availability slots.
- `POST /api/service/availability` — Batch-create availability slots (`201 Created`).
- `PUT /api/service/availability` — Replace availability calendar.

---

## 13. Frontend Architecture

- **Routing (`Frontend/src/App.jsx`)**: Uses `window.location.pathname` and `sess.role` from `AppContext` to render `Home` (`/`), `AdminPortal` (`/admin`), `DepartmentPortal` (`/service` or `/admin` for `dept` role, or admin impersonation), `CitizenPortal` (`/citizen` or `/login` when authenticated as `user`), or `LoginPage`.
- **State Management (`Frontend/src/context/AppContext.jsx`)**: Centralizes session state, current citizen/department data, theme, language, and toast notifications.
- **API Communication (`Frontend/src/utils/api.js`)**: Wraps `fetch` with `VITE_API_BASE_URL`, attaches `Authorization: Bearer <token>`, and handles automatic Supabase token refresh.
- **Internationalization (`Frontend/src/i18n/`)**: Supports English, Sinhala, and Tamil UI translations.

---

## 14. Backend Architecture

The backend follows a layered architecture:
- **Routers** (`admin/admin.py`, `citizen/citizen.py`, `citizen/announcement.py`, `services/service.py`, `shared/user/user.py`): Define FastAPI endpoints, request parsing, and role dependencies.
- **Schemas** (`*Schema.py`, `shared/schemas/schema.py`, `gemini/llm_schema.py`): Pydantic v2 models for request validation and response serialization.
- **Services** (`*_service.py`): Business logic, orchestration, and calls to Gemini AI.
- **Repositories** (`*_repository.py`): Async SQLAlchemy database queries.
- **Models** (`models/*.py`): SQLAlchemy ORM table definitions.
- **Schedulers** (`services/event_scheduler.py`, `services/availability_scheduler.py`): Background async tasks started in `main.py` lifespan.

---

## 15. Environment Variables and Configuration

### Backend (`Backend/.env`)
- `SUPABASE_URL` — Your Supabase project URL.
- `SUPABASE_KEY` — Your Supabase service/anon key used by the backend client.
- `DATABASE_URL` — Async PostgreSQL connection string (e.g., `postgresql+asyncpg://...`).
- `GEMINI_API_KEY` — Google Gemini API key.
- `GEMINI_MODEL` — Gemini model name (optional; defaults to `gemini-2.5-flash`).

### Frontend (`Frontend/.env`)
- `VITE_API_BASE_URL` — Base URL of the FastAPI backend (e.g., `http://127.0.0.1:8000`).
- `VITE_SUPABASE_URL` — Your Supabase project URL.
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public anonymous key.
- `VITE_SUPABASE_EMAIL_REDIRECT_TO` — Redirect URL after Supabase email confirmation.

---

## 16. Installation and Setup Instructions

### Prerequisites
- Python `>=3.13` and `uv`
- Node.js (LTS) and `npm`
- A Supabase project (PostgreSQL + Auth)
- A Google Gemini API key

### 1. Clone the Repository
```bash
git clone <repository-url>
cd GDG-Hackathon
```

### 2. Backend Setup
```bash
cd Backend
uv sync
```
Create `Backend/.env` with the required environment variables listed in [Section 15](#15-environment-variables-and-configuration).

### 3. Frontend Setup
```bash
cd Frontend
npm install
```
Create `Frontend/.env` with the required environment variables listed in [Section 15](#15-environment-variables-and-configuration).

---

## 17. Running the Application Locally

### Start the FastAPI Backend
From `Backend/`:
```bash
uv run uvicorn main:app --app-dir src/backend --reload --host 127.0.0.1 --port 8000
```
Interactive API docs will be available at `http://127.0.0.1:8000/docs`.

### Start the React Development Server
From `Frontend/`:
```bash
npm run dev
```
The Vite dev server will start (typically at `http://localhost:5173`).

---

## 18. Development Guidelines

- Keep backend layers separated: **Router → Service → Repository → Model**.
- Use Pydantic schemas for all API inputs/outputs and Gemini structured outputs.
- Enforce authentication and role checks on all protected routes using `get_current_user` or `require_roles(...)`.
- Never commit `.env` files, API keys, or credentials.

---

## 19. Current Implementation Status

- **Implemented**:
  - Supabase Auth integration with JWT verification and frontend token refresh.
  - Citizen request submission (text & audio) with Gemini AI classification and preview.
  - Citizen request management, event announcements (read/unread), and event feedback.
  - Admin mobile event CRUD, service summaries, availability views, and feedback views.
  - Service officer event acceptance/rejection, availability calendar management, request status updates, and AI request summarization.
  - Background event scheduler (`run_event_scheduler`) in FastAPI lifespan.
  - Multilingual React UI (English, Sinhala, Tamil).

---

## 20. Future Improvements

- Automated database migration workflow (e.g., Alembic) for `Backend/migrations/`.
- Comprehensive automated test suite (unit & integration tests) for backend services and frontend components.
- Real-time notifications (e.g., WebSockets or push notifications) for event updates and announcements.

---

## Instructions for AI Coding Agents

Future AI coding agents working on SewaLanka must follow these rules:

1. **Inspect Before Editing**: Always read existing routers, services, repositories, models, and frontend components before creating or modifying files to avoid duplicating functionality.
2. **Backend Layering**:
   - Place HTTP route handlers in `Backend/src/backend/<domain>/<domain>.py`.
   - Place business logic in `*_service.py` and database queries in `*_repository.py`.
   - Place SQLAlchemy models in `Backend/src/backend/models/` and Pydantic schemas in `*Schema.py` or `shared/schemas/`.
3. **Authentication & Authorization**:
   - Always use `require_roles(UserRole.ADMIN | UserRole.CITIZEN | UserRole.SERVICE_OFFICER)` or `get_current_user` from `shared/user/dependencies.py`.
   - Do not bypass Supabase JWT validation.
4. **Database Rules**:
   - Respect existing foreign keys, `ON DELETE` behaviors, `CHECK` constraints, and unique constraints (e.g., `uq_feedback_event_citizen`).
5. **Frontend Integration**:
   - Route all backend HTTP calls through `Frontend/src/utils/api.js` so `VITE_API_BASE_URL`, `Bearer` tokens, and automatic token refresh are handled consistently.
   - Manage shared auth/user state in `Frontend/src/context/AppContext.jsx`.
6. **AI Integration**:
   - Add or modify Gemini prompts and structured schemas in `Backend/src/backend/gemini/gemini.py` and `llm_schema.py` using `response_schema`.
