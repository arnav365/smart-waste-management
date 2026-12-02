# Supabase Setup Guide — SmartWaste

This guide walks you through setting up your Supabase PostgreSQL project and applying the database migrations for SmartWaste.

---

## 1. Create a Supabase Project
1. Log in to your account at [supabase.com](https://supabase.com).
2. Click **New project** and select your organization.
3. Name your project (e.g. `smartwaste-dev`).
4. Set a strong database password and choose your preferred region (e.g. `ap-south-1` Mumbai, India).
5. Click **Create new project** and wait for provisioning to complete.

---

## 2. Obtain API Credentials
1. In the Supabase project dashboard, navigate to **Project Settings** (gear icon) > **API**.
2. Locate the following two configuration values:
   - **Project URL** (e.g., `https://abcdefghijklm.supabase.co`)
   - **Project API Keys** -> `anon` / `public` (starts with `eyJ...`)
3. **DO NOT** use or expose the `service_role` secret key. The frontend only uses the public `anon` key with Row Level Security (RLS).

---

## 3. Configure Local Environment Variables

### Server (`server/.env`)
```bash
cp server/.env.example server/.env
```
Populate:
```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173

SUPABASE_URL=https://your-actual-project-ref.supabase.co
SUPABASE_ANON_KEY=your-actual-anon-key
```

### Client (`client/.env`)
```bash
cp client/.env.example client/.env
```
Populate:
```env
VITE_API_URL=http://localhost:5000
VITE_SUPABASE_URL=https://your-actual-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-actual-anon-key
```

---

## 4. Run Database Migrations

### Migration 001: Health Check Table
1. In the Supabase dashboard, open the **SQL Editor** from the left navigation bar.
2. Click **New query**.
3. Open `server/migrations/001_initial_health_check.sql`, copy its entire contents, and paste it into the SQL Editor.
4. Click **Run** (or press `Ctrl+Enter`).
5. Verify the table `system_health` is created with 1 row:
   ```sql
   SELECT * FROM public.system_health;
   ```

### Migration 002: User Profiles & Role-Based Access Control (RBAC)
1. In the SQL Editor, create a **New query**.
2. Open `server/migrations/002_user_profiles_and_rbac.sql`, copy its entire contents, and paste it into the SQL Editor.
3. Click **Run** (or press `Ctrl+Enter`).
4. This migration provisions:
   - `public.profiles` table linked to `auth.users(id) ON DELETE CASCADE`.
   - RBAC roles: `'resident'`, `'worker'`, and `'admin'`.
   - Security helper function `public.is_admin()`.
   - Row Level Security (RLS) policies enforcing self-profile reading and admin oversight.
   - Database trigger `trg_prevent_role_change` preventing self-promotion to `admin`.
   - Database trigger `on_auth_user_created` auto-provisioning profiles from `auth.users` while demoting any malicious public signup claiming `admin` down to `'resident'`.

### Migration 003: Demo Account Provisioning & Admin Elevation
1. Open `server/migrations/003_seed_demo_accounts.sql`.
2. Copy and paste into the Supabase SQL Editor and click **Run**.
3. This creates or updates the three demo accounts with confirmed credentials and enforces their roles:
   - **Resident**: `resident@smartwaste.demo` / `Resident@123` (`resident`)
   - **Worker**: `worker@smartwaste.demo` / `Worker@123` (`worker`)
   - **Admin**: `admin@smartwaste.demo` / `Admin@123` (`admin`)
4. Alternatively, execute via the backend utility with your service-role key:
   ```bash
   npm run seed:demo -- --service-key=YOUR_SUPABASE_SERVICE_ROLE_KEY
   ```

### Migration 004: Waste Reports & Storage Setup
1. Open `server/migrations/004_waste_reports.sql`.
2. Copy and paste into the Supabase SQL Editor and click **Run**.
3. This migration provisions:
   - `public.waste_reports` table with foreign keys to `auth.users(id)` and `public.profiles(id)`.
   - 10 waste categories constraint: `General Waste`, `Plastic`, `Paper`, `Glass`, `Metal`, `Organic Waste`, `Electronic Waste`, `Hazardous Waste`, `Construction Waste`, `Other`.
   - 6 workflow statuses constraint: `submitted`, `acknowledged`, `assigned`, `in_progress`, `resolved`, `rejected`.
   - Geographic coordinates (`latitude`, `longitude`, `ward`, `location_address`).
   - Image reference URL (`image_url`).
   - Row Level Security (RLS) policies:
     - Residents can select their own reports.
     - Workers and Admins can select all reports.
     - Authenticated users can insert reports with `user_id = auth.uid()`.
     - Workers and Admins can update status, notes, and worker assignments.
   - Anti-tamper database trigger `trg_enforce_waste_report_updates`: Prevents residents from altering ticket statuses or reassigning ownership.
   - Automatic creation of the `waste-reports` public storage bucket in `storage.buckets`.
   - Storage RLS policies on `storage.objects` allowing authenticated users to upload to their own user directory (`<user_id>/<filename>`) and public read access.

### Migration 005: Report Worker Assignment Workflow & Scoped Access
1. Open `server/migrations/005_report_assignment_workflow.sql`.
2. Copy and paste into the Supabase SQL Editor and click **Run**.
3. This migration provisions:
   - Columns `assignment_notes` and `completion_notes` on `public.waste_reports`.
   - Foreign key constraint `fk_waste_reports_assigned_profile` linking `assigned_to` to `public.profiles(id)`.
   - Worker-scoped Row Level Security (RLS) policies:
     - Workers can ONLY view and update reports explicitly assigned to their account (`assigned_to = auth.uid()`).
     - Admins can view and update all reports.
     - Residents can only view their own reports.
   - Database trigger update enforcing that ONLY administrators can assign or reassign reports, and residents cannot tamper with status or assignments.

---

## 5. Supabase Storage Bucket Verification
If the SQL editor did not create the bucket automatically (e.g. storage schema permissions):
1. In the Supabase dashboard, navigate to **Storage** from the left navigation bar.
2. Click **New bucket**.
3. Name the bucket: `waste-reports`.
4. Toggle **Public bucket** to `ON` (so images can be viewed in the UI).
5. Set file size limit to `5 MB` and allowed MIME types: `image/jpeg`, `image/png`, `image/webp`.
6. Click **Save bucket**.
7. In **Storage > Policies**, ensure users can upload to their own folder (`user_id/*`).

---

## 6. Verify the Connection & Auth
Start the backend and frontend:

```bash
# Terminal 1: Run backend
npm run dev:server

# Terminal 2: Run frontend
npm run dev:client
```

Test database health:
```bash
curl http://localhost:5000/api/health/db
```

Expected Response:
```json
{
  "status": "healthy",
  "database": "connected",
  "latencyMs": 85,
  "data": {
    "service_name": "smartwaste-core",
    "status": "operational",
    "version": "0.1.0"
  }
}
```
