# SmartWaste — Intelligent Waste Management System

Intelligent, IoT-ready waste collection management, fleet dispatch, and civic grievance resolution platform.

This repository contains the completed **Week 1 Foundation**, **Week 2 Professional Frontend Development**, **Week 3 Authentication and Role-Based Access Control (RBAC)**, and **Week 4 Waste Reporting & Image Upload**, providing a complete municipal SaaS experience built with React 18, Vite, Tailwind CSS v4, Leaflet, and Chart.js, backed by a Node.js Express REST API and Supabase PostgreSQL with active Row Level Security (RLS) and Supabase Storage.

---

## Tech Stack

- **Frontend**: [React 18](https://react.dev/), [Vite 6](https://vitejs.dev/), [Tailwind CSS v4](https://tailwindcss.com/), [React Router v7](https://reactrouter.com/)
- **UI & Analytics Libraries**: [Leaflet](https://leafletjs.com/) + [React Leaflet](https://react-leaflet.js.org/), [Chart.js](https://www.chartjs.org/) + [react-chartjs-2](https://react-chartjs-2.js.org/), [Lucide React](https://lucide.dev/)
- **Backend**: [Node.js](https://nodejs.org/) (ES Modules), [Express](https://expressjs.com/)
- **Database**: [Supabase PostgreSQL](https://supabase.com/) via `@supabase/supabase-js`
- **Testing & Quality**: [Vitest](https://vitest.dev/), [Supertest](https://github.com/ladjs/supertest), [ESLint 9](https://eslint.org/)
- **Cloud Restriction**: Zero AWS dependencies.

---

## Required Application Pages (Week 2 UI/UX)

The frontend implements the complete set of required municipal pages with responsive desktop, tablet, and mobile layouts:

1. **Landing Page** (`/`):
   - Hero section with civic value proposition
   - Project introduction with feature pillars
   - Visual 4-step "How It Works" workflow (Telemetry &rarr; Reporting &rarr; Dynamic Dispatch &rarr; Recovery)
   - Environmental impact statistics (18.4 Tons CO₂ offset, 42.6% landfill diversion, 28.5k kg plastics recycled, 3,820 L fuel saved)
   - Call-to-action buttons
   - Municipal footer

2. **Dashboard** (`/dashboard` and `/resident`):
   - Total waste reports (184)
   - Pending complaints (14)
   - Completed collections (1,420)
   - Recycled waste statistics (38.5% rate)
   - Recent municipal activity feed with timestamps and status badges
   - Waste collection charts (weekly influx trends & material composition doughnut)
   - Quick action buttons (Report Waste, Live Map, Export Report)

3. **Waste Reporting** (`/report` and `/waste-reporting`):
   - Report waste form UI with real-time field validation
   - Visual category selection cards (Plastics, Organic, E-Waste, Hazardous, Overflow, Construction)
   - Problem description field with character counter
   - Location selection (Preset landmark dropdown, GPS coordinates, "Use My GPS Location" simulation)
   - Image upload interface with drag-and-drop file dropzone, format/size limits, thumbnail preview, and removal
   - Submit button with loading spinner state

4. **Live Map** (`/map` and `/live-map`):
   - Leaflet map with OpenStreetMap tiles
   - Smart bin markers color-coded by fill percentage (&ge;80% Critical, 50-79% Warning, &lt;50% Normal)
   - Waste report markers with priority indicators
   - Municipal collection transfer stations & recycling depots
   - Comprehensive map legend overlay
   - Layer toggles and category/fill threshold filters

5. **My Reports** (`/reports` and `/my-reports`):
   - List of submitted reports in a filterable `DataTable`
   - Real-time report status badges (In Progress, Pending, Resolved)
   - Submission date and category display
   - Search bar with live debounce and status/category dropdown filters
   - Report detail modal with full incident history and citizen 5-star satisfaction rating form

6. **Collection Worker Dashboard** (`/worker-dashboard` and `/worker`):
   - Assigned collection route tasks with progress bars
   - Route and task status controls (In Progress, Pending, Completed)
   - Interactive checkpoint checklist with "Mark Emptied" state toggle
   - Collection location coordinates, truck payload counters, and fuel efficiency metrics
   - Quick route switcher between assigned municipal shifts

7. **Admin Dashboard** (`/admin-dashboard` and `/admin`):
   - Comprehensive city-wide system overview
   - User statistics (14,820 registered citizens, 34 active workers on duty)
   - Waste report statistics (96.8% resolution SLA rate, 3.4h average resolution)
   - Collection monitoring (active fleet compactor telemetry, tonnage cleared)
   - Priority grievance triage feed with direct dispatch links
   - Multi-chart analytics (Influx line chart, segregation doughnut, sector bar chart)

8. **Profile and Settings** (`/profile-settings` and `/settings`):
   - Tab 1: **User Profile** (Full name, email, phone, ward assignment, residential street address, alert settings)
   - Tab 2: **Account Information** (Citizen/Staff ID, security password update form, RLS protection indicator)
   - Tab 3: **Settings Layout** (Critical bin fill threshold range slider, automated dispatch engine toggle, live Supabase database health probe)

---

## Reusable Components

Located in `client/src/components/`:

- **Layout Components**:
  - `Sidebar` (`components/layout/Sidebar.jsx`): Responsive sidebar navigation with role preview switcher.
  - `Navbar` / `TopNav` (`components/layout/Navbar.jsx`): Top navigation bar with integrated search, backend status pill, and notifications toggle.
  - `DashboardLayout` (`components/layout/DashboardLayout.jsx`): Unified dashboard shell with dynamic titles.
  - `PublicLayout` (`components/layout/PublicLayout.jsx`): Public navigation shell with mobile drawer and footer.
  - `Footer` (`components/layout/Footer.jsx`): Municipal platform footer.

- **Common Components**:
  - `StatCard` (`components/common/StatCard.jsx`): Metric container with positive/negative trend pills and Lucide icons.
  - `ChartCard` (`components/common/ChartCard.jsx`): Card container for charts with date/period selectors and action slots.
  - `DataTable` (`components/common/DataTable.jsx`): Generic searchable, category-filtered, and paginated table.
  - `StatusBadge` (`components/common/StatusBadge.jsx`): Semantic status badge with color coding.
  - `SearchBar` (`components/common/SearchBar.jsx`): Dedicated search component with clear button and keyboard hint.
  - `NotificationPanel` (`components/common/NotificationPanel.jsx`): Notification drawer with unread counter, tab filters, and "Mark read".
  - `EmptyState` (`components/common/EmptyState.jsx`): Contextual empty state with backend pending notices.
  - `LoadingSpinner` (`components/common/LoadingSpinner.jsx`): Accessible animated SVG loading state.
  - `Modal` (`components/common/Modal.jsx`): Accessible modal dialog with focus management and backdrop blur.
  - `ToastContext` (`context/ToastContext.jsx`): Non-blocking toast alert provider.

- **Visualizations & Maps**:
  - `WasteMap` (`components/maps/WasteMap.jsx`): Leaflet OpenStreetMap container with custom HTML markers.
  - `WasteTrendsChart` (`components/charts/WasteTrendsChart.jsx`): Daily waste tonnage line chart.
  - `WasteCompositionChart` (`components/charts/WasteCompositionChart.jsx`): Segregation breakdown doughnut.
  - `CollectionBarChart` (`components/charts/CollectionBarChart.jsx`): Sector completion efficiency bar chart.

---

## Week 3 Authentication & Role-Based Access Control (RBAC)

SmartWaste implements a secure, multi-tier authentication and RBAC architecture:

- **Supabase Authentication**:
  - Email and password registration with client and server metadata enforcement.
  - Email/password login with automatic session persistence across refreshes (`localStorage`).
  - Secure session restoration and auth state subscription (`onAuthStateChange`).
  - Password recovery flow (`/forgot-password` and `/reset-password`).
  - Session termination (logout) updating global UI context and storage.

- **Role-Based Access Control (RBAC)**:
  - 3 Core Personas: `resident`, `worker`, `admin`.
  - Linked database profile table (`public.profiles`) tied to `auth.users(id) ON DELETE CASCADE`.
  - **Security Rule**: Users cannot self-promote to `admin`. Public registration only supports `resident` or `worker`.
  - PostgreSQL trigger `trg_prevent_role_change` rejects unauthorized role column modifications.
  - PostgreSQL trigger `on_auth_user_created` automatically provisions profiles upon signup and demotes any public `admin` claim to `resident`.
  - Row Level Security (RLS) ensures users can only read their own profile, while admins can view all profiles.

- **Express Security Middleware & Endpoints**:
  - `authenticateToken`: Cryptographically verifies incoming Bearer JWTs via Supabase server-side API (`supabase.auth.getUser(token)`).
  - `requireRole(...roles)`: Enforces RBAC permissions, returning `403 Forbidden` on role mismatches.
  - `GET /api/auth/me`: Retrieves authenticated user profile and permissions.
  - `GET /api/auth/admin-only`: Guarded route accessible only to `admin`.
  - `GET /api/auth/worker-or-admin`: Guarded route accessible to `worker` and `admin`.

- **Frontend Auth Guards**:
  - `AuthProvider` (`context/AuthContext.jsx`): Global auth context exposing `user`, `profile`, `role`, `signIn`, `signUp`, `signOut`, `resetPassword`, `updatePassword`.
  - `ProtectedRoute` (`components/common/ProtectedRoute.jsx`): Redirects unauthenticated traffic to `/login` and renders an access-restricted boundary when role permissions are insufficient.
  - Dynamic `Navbar` and `Sidebar` displaying active user credentials, role badge, and role-scoped navigation links.

---

## Waste Reporting & Storage (Week 4 Implementation)

- **Database Table**: `public.waste_reports` with foreign keys to `auth.users(id)` and `public.profiles(id)`.
- **10 Waste Categories**: General Waste, Plastic, Paper, Glass, Metal, Organic Waste, Electronic Waste, Hazardous Waste, Construction Waste, Other.
- **6 Report Statuses**: `submitted` &rarr; `acknowledged` &rarr; `assigned` &rarr; `in_progress` &rarr; `resolved` / `rejected`.
- **Supabase Storage**: Dedicated `waste-reports` bucket with scoped user folders (`<user_id>/<filename>`), public viewing URLs, and format validation (JPG, PNG, WebP up to 5MB).
- **Interactive Leaflet Location Picker**: Custom drag-and-drop marker pin on Leaflet map with address reverse lookup simulation and coordinate locking.
- **Express Waste Reporting REST API**:
  - `POST /api/reports`: Authenticated residents create verified reports with server-side category and boundary validation.
  - `GET /api/reports/my`: Authenticated residents query only their submitted reports.
  - `GET /api/reports`: Workers and Admins retrieve city-wide reports with optional category, status, and pagination filters.
  - `GET /api/reports/:id`: Retrieve single report by ID (scoped to owner or staff).
  - `PATCH /api/reports/:id/status`: Workers and Admins update workflow status, dispatch assignment, and operational notes.
- **Role-Based UI Integration**:
  - **Resident Dashboard & My Reports**: Displays live metrics (`total`, `pending`, `in_progress`, `resolved`), submission timeline, and detailed modal with photo preview.
  - **Admin Complaint Management**: Centralized triage table with full inspection modal and worker dispatch capability.
  - **Worker Operational Dashboard**: Real-time assignment queue with field status update modal (`in_progress`, `resolved`).

---

## Repository Structure

```text
smartwaste/
├── client/                     # React 18 + Vite 6 + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── charts/         # WasteTrendsChart, WasteCompositionChart, CollectionBarChart, ChartSetup
│   │   │   ├── common/         # StatCard, ChartCard, DataTable, StatusBadge, SearchBar, NotificationPanel, EmptyState, LoadingSpinner, Modal
│   │   │   ├── layout/         # PublicLayout, DashboardLayout, Sidebar, Navbar, TopNav, Footer
│   │   │   └── maps/           # WasteMap (Leaflet + OpenStreetMap)
│   │   ├── context/            # ToastContext
│   │   ├── data/               # demoData.js (clearly marked UI preview records)
│   │   ├── pages/
│   │   │   ├── admin/          # AdminDashboardPage, ComplaintManagementPage, CollectionTeamPage, AnalyticsPage
│   │   │   ├── public/         # LandingPage, AboutPage, LoginPage, RegisterPage
│   │   │   ├── resident/       # ComplaintDetailPage
│   │   │   ├── system/         # NotFoundPage
│   │   │   ├── worker/         # WorkerDashboard, AssignedTasksPage, TaskDetailPage, CollectionHistoryPage
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── WasteReportingPage.jsx
│   │   │   ├── LiveMapPage.jsx
│   │   │   ├── MyReportsPage.jsx
│   │   │   ├── ProfileSettingsPage.jsx
│   │   │   └── StatusPage.jsx
│   │   ├── services/           # api.js (Reusable API client)
│   │   ├── App.jsx             # React Router v7 routes
│   │   ├── index.css           # Tailwind CSS v4 + Leaflet custom styles
│   │   └── main.jsx            # React root mount
│   ├── .env.example            # Client environment template
│   ├── eslint.config.js        # ESLint 9 flat config
│   ├── package.json            # Frontend dependencies
│   └── vite.config.js          # Vite config with @tailwindcss/vite
├── server/                     # Express REST API
│   ├── migrations/             # Versioned SQL migrations (001_initial_health_check.sql)
│   ├── src/
│   │   ├── config/             # Environment validation
│   │   ├── controllers/        # Health check controllers (/api/health, /api/health/db)
│   │   ├── lib/                # Supabase client factory
│   │   ├── middleware/         # Centralized error handler, 404, CORS
│   │   ├── routes/             # API routes
│   │   ├── app.js              # Express app
│   │   └── server.js           # Server listener
│   ├── tests/                  # Automated Vitest/Supertest test suites
│   ├── .env.example            # Server environment template
│   ├── eslint.config.js        # ESLint 9 flat config for Node ESM
│   └── package.json            # Server dependencies
├── docs/                       # Project documentation
│   ├── screenshots/            # Headless browser captures of all 8 primary pages
│   ├── architecture.md         # System architecture and security boundary
│   └── supabase-setup.md       # Step-by-step Supabase guide
├── .gitignore                  # Git ignore rules protecting secrets & assets
├── package.json                # Monorepo management scripts
└── README.md                   # This project guide
```

---

## Commands to Run the Application

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Start the Application

In terminal 1 (Backend API):
```bash
npm run dev:server
```
API runs on `http://localhost:5000`.

In terminal 2 (Frontend Client):
```bash
npm run dev:client
```
Client runs on `http://localhost:5173`.

### 3. Verify Quality & Tests

```bash
# Run all linters (0 errors, 0 warnings)
npm run lint

# Run backend test suites (3 of 3 passed)
npm test

# Run frontend production build
npm run build
```

### 4. Verify Live Health Endpoints

```bash
curl http://localhost:5000/api/health
curl http://localhost:5000/api/health/db
```
Both return `HTTP 200 OK` with `status: "healthy"` and `database: "connected"`.
