# SmartWaste Architecture — Week 1 Foundation

## System Overview
SmartWaste is an intelligent waste management platform designed to monitor bin levels, optimize waste collection routes, and provide actionable analytics for municipal and commercial operations.

Week 1 establishes the production-grade foundational architecture, security boundaries, and automated health diagnostics.

```
+-------------------------------------------------------------+
|                      Client (Browser)                       |
|   React 18 + Vite 6 + Tailwind CSS v4 + React Router v7     |
|   Leaflet / Chart.js dependencies loaded for future weeks    |
+------------------------------+------------------------------+
                               |
                   HTTP / REST | (Configured via VITE_API_URL)
                               v
+-------------------------------------------------------------+
|                     Server (Node.js)                        |
|   Express (ESM) + Strict CORS + Centralized Error Handling  |
|   Endpoints: /api/health, /api/health/db                    |
+------------------------------+------------------------------+
                               |
                  HTTPS / REST | @supabase/supabase-js
                               v
+-------------------------------------------------------------+
|                 Supabase PostgreSQL Cloud                   |
|   Row Level Security (RLS) Active                           |
|   Table: public.system_health (Migration 001)               |
+-------------------------------------------------------------+
```

---

## Key Architectural Decisions

### 1. Client-Server Separation
The application is split cleanly into `client/` and `server/`:
- **`client/`**: Pure client-side SPA built with Vite. It does not contain any database driver or direct database connections.
- **`server/`**: Stateless Express API using Node.js ECMAScript Modules (`"type": "module"`). Acts as the secure gateway to PostgreSQL.

### 2. Zero Secret Exposure Boundary
- Supabase credentials (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) are managed strictly on the server in `server/.env`.
- No database credentials, service-role keys, or secrets are bundled into client assets or exposed in client builds.
- All `.env*` files (except `.env.example`) are blocked via `.gitignore`.

### 3. Database Security & Row Level Security (RLS)
- Supabase PostgreSQL enforces Row Level Security (`ENABLE ROW LEVEL SECURITY`) on all tables from day one.
- For the `system_health` health-check table:
  - Only `SELECT` permission is granted to `anon` and `authenticated` roles.
  - No `INSERT`, `UPDATE`, or `DELETE` grants are exposed publicly.

### 4. Health Check Strategy
- `/api/health`: Instant process-level check reporting uptime, service name, version, and environment. Used by load balancers and orchestrators.
- `/api/health/db`: Deep health check querying `public.system_health`.
  - If credentials are not yet set up, it returns a descriptive `503 Service Unavailable` with `status: "unconfigured"` rather than throwing unhandled exceptions or crashing the server.
  - If configured and operational, returns `200 OK` with query latency.

---

## Future Feature Scope Separation
To ensure clean isolation of Week 1 deliverables:
- Route mapping (`leaflet`, `react-leaflet`) and data visualization (`chart.js`, `react-chartjs-2`) are installed and ready for integration in upcoming milestones.
- The Week 1 frontend acts solely as an operational health dashboard and system diagnostics center.

