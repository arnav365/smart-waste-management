# SmartWaste Production Deployment Guide (Vercel + Render + Supabase + Gemini)

This guide covers deploying SmartWaste using:
- **Frontend**: [Vercel](https://vercel.com/) (`client/`)
- **Backend REST API**: [Render](https://render.com/) (`server/`)
- **Database, Auth & Storage**: [Supabase](https://supabase.com/)
- **AI Services**: Google Gemini API (server-side only)

> **Security Rule**: Never place `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in Vercel or any `VITE_*` variable.

---

## 1. Vercel Project Configuration (Frontend)

1. Import your GitHub repository in Vercel (**Add New → Project**).
2. Configure **Project Settings**:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `client`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
   - **Node.js Version**: `20.x` (or `22.x` / `>=20`)
3. SPA routing is handled by `client/vercel.json`, which rewrites all non-asset routes (`/admin`, `/report`, `/dashboard`, `/profile`, `/worker`, `/reset-password`, etc.) to `/index.html`.
4. Add **Environment Variables** in Vercel (names only—enter your real values in the Vercel Dashboard):
   - `VITE_API_URL` — Your deployed Render backend base URL (e.g. `https://<your-render-service>.onrender.com`, **no trailing slash**)
   - `VITE_SUPABASE_URL` — Your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` — Your Supabase `anon` / publishable key

> **Important**: Vite bakes `VITE_*` variables into the static bundle at **build time**. If you update `VITE_API_URL` in Vercel later, trigger a **Redeploy** so the bundle picks up the new URL.

---

## 2. Render Service Configuration (Backend)

You can either deploy using the root `render.yaml` Blueprint or configure a **Web Service** manually in Render:

- **Environment / Runtime**: `Node` (`>=20`)
- **Root Directory**: `server`
- **Build Command**: `npm install`
- **Start Command**: `npm start` (executes `node src/server.js`, binding to Render's `process.env.PORT`)
- **Health Check Path**: `/api/health`

Add the following **Environment Variables** in Render (names only—never commit real values):

| Variable Name | Required | Purpose / Notes |
| --- | --- | --- |
| `NODE_ENV` | Yes | Set to `production` |
| `CLIENT_ORIGIN` | Yes | Deployed Vercel frontend URL (supports comma-separated origins if using a custom domain + `vercel.app` domain) |
| `SUPABASE_URL` | Yes | Supabase Project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase `anon` / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only secret for notifications & anonymized resident duplicate scans |
| `AI_PROVIDER` | Yes | `gemini` (default) |
| `GEMINI_API_KEY` | Yes | Google Gemini API key (server-side only) |
| `GEMINI_MODEL` | Recommended | `gemini-3-flash-preview` |
| `AI_TIMEOUT_MS` | Optional | Request timeout in ms (default `20000`) |
| `AI_MAX_IMAGE_SIZE_MB` | Optional | Max image size in MB (default `5`) |
| `DUPLICATE_RADIUS_METERS` | Optional | Geospatial duplicate radius in meters (default `250`) |
| `DUPLICATE_WINDOW_DAYS` | Optional | Lookback window in days (default `14`) |

*(Note: Do **not** hardcode `PORT` in Render if Render assigns it dynamically; `server/src/config/environment.js` reads `process.env.PORT` automatically.)*

---

## 3. Supabase URL, Auth & Migration Verification

### A. Auth URL Configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
1. Set **Site URL** to your production Vercel URL (`https://<your-app>.vercel.app`).
2. Add your production URLs to **Redirect URLs**:
   - `https://<your-app>.vercel.app/**`
   - `https://<your-app>.vercel.app/reset-password`
   - Keep `http://localhost:5173/**` if you continue testing locally.

### B. Read-Only Database Verification for Migration 009
Run these read-only queries in **Supabase Dashboard → SQL Editor** to confirm `009_duplicate_detection.sql` is active in your live project:

```sql
-- 1. Verify table & columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'duplicate_reviews'
ORDER BY ordinal_position;

-- 2. Verify indexes on waste_reports and duplicate_reviews
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('waste_reports', 'duplicate_reviews')
ORDER BY tablename, indexname;

-- 3. Verify RLS enabled & admin policy
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public' AND tablename = 'duplicate_reviews';

SELECT policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'duplicate_reviews';

-- 4. Verify trigger
SELECT trigger_name, event_manipulation, action_timing
FROM information_schema.triggers
WHERE event_object_schema = 'public' AND event_object_table = 'duplicate_reviews';
```

---

## 4. CORS Configuration

- `server/src/app.js` reads `CLIENT_ORIGIN`, strips trailing slashes, and supports comma-separated origins (e.g., `https://smartwaste.vercel.app,https://smartwaste.example.com`).
- Ensure `CLIENT_ORIGIN` in Render matches the exact protocol and hostname of your Vercel site (`https://...` with no path).

---

## 5. Gemini Production Quota Considerations

- Free-tier Gemini API keys enforce low daily request quotas (e.g., 20 requests/day on `gemini-3-flash-preview`).
- `GeminiProvider` includes automatic Flash model fallback (`gemini-flash-latest`, `gemini-flash-lite-latest`, `gemini-3.1-flash-lite`), per-attempt timeout caps, and short cooldowns on `429`/`503`.
- Weeks 7.3 (Report Quality) and 7.5 (Admin Insights) fall back gracefully to deterministic scoring when Gemini is unavailable, while Week 7.1/7.2 (Image Classification) requires an active vision model quota.
- For production traffic, enable billing / higher-tier quota on your Google AI Studio / Gemini API project.

---

## 6. Health-Check Verification

After deploying Render:
1. `GET https://<your-render-service>.onrender.com/api/health` → Expect `HTTP 200` with `"status": "healthy"`.
2. `GET https://<your-render-service>.onrender.com/api/health/db` → Expect `HTTP 200` with `"database": "connected"`.
3. `GET https://<your-render-service>.onrender.com/api/ai/status` → Expect `HTTP 200` with `"aiAvailable": true`.

---

## 7. Post-Deployment Testing Checklist

### Resident Role
- [ ] Register / log in at `/login` and refresh `/dashboard`, `/report`, and `/profile` (confirm Vercel SPA rewrite works without 404).
- [ ] Upload a waste image on `/report`, run **Analyze Image with AI** (Week 7.1), accept/reject/override category suggestion (Week 7.2).
- [ ] Click **Improve Report with AI** (Week 7.3), verify quality score and apply/reject controls.
- [ ] Submit a report near an existing open report to verify the **Duplicate Warning Panel** (Week 7.4), then confirm **Continue and Submit New Report** creates the report and uploads the photo to Supabase Storage.

### Worker Role
- [ ] Log in as a Worker, verify `/worker` loads assigned tasks and `/admin` or `/report` routes are access-restricted.
- [ ] Update a task status (`in_progress` → `resolved`) and verify resident/admin notifications trigger.

### Admin Role
- [ ] Log in as Admin and open `/admin` (refresh page to confirm SPA rewrite).
- [ ] Verify **AI Smart Admin Insights** (Week 7.5) loads measured KPIs, hotspots, charts, and **Refresh Analysis** works.
- [ ] Verify **AI Duplicate Report Review** (Week 7.4) shows `migrationRequired: false` and persists **Mark Duplicate** / **Not Duplicate** decisions across page refreshes.
- [ ] Open `/admin/analytics`, test date filters, and verify **Export Analytics (CSV)**.
