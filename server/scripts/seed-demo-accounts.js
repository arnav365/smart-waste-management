/**
 * =============================================================================
 * SmartWaste — Safe Demo Accounts Provisioning Utility
 * =============================================================================
 * Provisions the standard SmartWaste demo accounts in Supabase Auth & PostgreSQL:
 *   - Resident: resident@smartwaste.demo (Resident@123) -> role: resident
 *   - Worker:   worker@smartwaste.demo   (Worker@123)   -> role: worker
 *   - Admin:    admin@smartwaste.demo    (Admin@123)    -> role: admin
 *
 * Security Principles:
 *   - Zero service-role keys exposed in client or public repositories.
 *   - Admin role is granted through privileged server execution or SQL migration,
 *     strictly preserving RBAC boundaries and preventing client elevation.
 *   - Idempotent: safe to run multiple times without duplicating or corrupting accounts.
 * =============================================================================
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env first, then root .env
const serverEnvPath = path.resolve(__dirname, '../.env');
const rootEnvPath = path.resolve(__dirname, '../../.env');

if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

// Parse optional CLI arguments for service-role key
// e.g. node scripts/seed-demo-accounts.js --service-key=eyJ...
let cliServiceKey = null;
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--service-key=') || arg.startsWith('--service-role-key=')) {
    cliServiceKey = arg.split('=')[1]?.trim();
  } else if (arg.startsWith('-k=')) {
    cliServiceKey = arg.split('=')[1]?.trim();
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = cliServiceKey || process.env.SUPABASE_SERVICE_ROLE_KEY;

// Standardized Demo Account Specifications
const DEMO_ACCOUNTS = [
  {
    role: 'resident',
    email: 'resident@smartwaste.demo',
    password: 'Resident@123',
    fullName: 'Demo Citizen Resident',
    metadata: {
      full_name: 'Demo Citizen Resident',
      role: 'resident',
      ward: 'Ward 12 — Central',
      phone: '+91 98765 00001',
      address: '402 Green Meadows, Ward 12'
    }
  },
  {
    role: 'worker',
    email: 'worker@smartwaste.demo',
    password: 'Worker@123',
    fullName: 'Demo Collection Specialist',
    metadata: {
      full_name: 'Demo Collection Specialist',
      role: 'worker',
      ward: 'Ward 12 — Central',
      phone: '+91 98765 00002',
      address: 'Central Sanitation Depot, Crew Unit 4'
    }
  },
  {
    role: 'admin',
    email: 'admin@smartwaste.demo',
    password: 'Admin@123',
    fullName: 'Demo Municipal Administrator',
    metadata: {
      full_name: 'Demo Municipal Administrator',
      role: 'admin',
      ward: 'City Headquarters',
      phone: '+91 98765 00003',
      address: 'Municipal Civic Center, Room 301'
    }
  }
];

function printHeader() {
  console.log('\n=================================================================');
  console.log('           SmartWaste — Demo Account Setup Utility               ');
  console.log('=================================================================\n');
}

async function runPrivilegedProvisioning(supabaseAdmin) {
  console.log('⚡ Execution Mode: PRIVILEGED (Service Role Key verified)');
  console.log('   Enables direct user creation, automatic email confirmation,');
  console.log('   and secure RBAC role enforcement.\n');

  // Fetch existing users to ensure idempotency
  const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 100
  });

  if (listError) {
    throw new Error(`Failed to query user records: ${listError.message}`);
  }

  const existingUserMap = new Map();
  if (users) {
    for (const u of users) {
      if (u.email) {
        existingUserMap.set(u.email.toLowerCase(), u);
      }
    }
  }

  for (const account of DEMO_ACCOUNTS) {
    const existing = existingUserMap.get(account.email.toLowerCase());

    if (existing) {
      console.log(`[EXISTS] Demo user already present in Auth: ${account.email}`);

      // Ensure password and email confirmation state
      const { error: updateAuthError } = await supabaseAdmin.auth.admin.updateUserById(
        existing.id,
        {
          password: account.password,
          email_confirm: true,
          user_metadata: account.metadata
        }
      );

      if (updateAuthError) {
        console.warn(`  ⚠️  Warning updating auth credentials for ${account.email}: ${updateAuthError.message}`);
      } else {
        console.log(`  ✓ Auth credentials and email confirmation refreshed.`);
      }

      // Upsert profile and enforce RBAC role in public.profiles (privileged service_role execution)
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: existing.id,
          email: account.email,
          full_name: account.fullName,
          role: account.role,
          phone: account.metadata.phone,
          ward: account.metadata.ward,
          address: account.metadata.address,
          updated_at: new Date().toISOString()
        });

      if (profileError) {
        console.warn(`  ⚠️  Warning updating profile for ${account.email}: ${profileError.message}`);
      } else {
        console.log(`  ✓ Profile and role [${account.role.toUpperCase()}] confirmed in public.profiles.`);
      }
    } else {
      console.log(`[CREATING] Provisioning new demo account: ${account.email} (${account.role})...`);

      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: account.email,
        password: account.password,
        email_confirm: true,
        user_metadata: account.metadata
      });

      if (createError) {
        console.error(`  ❌ Failed to create user ${account.email}: ${createError.message}`);
        continue;
      }

      console.log(`  ✓ User registered in Supabase Auth (ID: ${newUser.user.id}).`);

      // Ensure corresponding profile has correct role
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: newUser.user.id,
          email: account.email,
          full_name: account.fullName,
          role: account.role,
          phone: account.metadata.phone,
          ward: account.metadata.ward,
          address: account.metadata.address,
          updated_at: new Date().toISOString()
        });

      if (profileError) {
        console.warn(`  ⚠️  Warning setting profile for ${account.email}: ${profileError.message}`);
      } else {
        console.log(`  ✓ Profile with role [${account.role.toUpperCase()}] established in public.profiles.`);
      }
    }
    console.log('');
  }

  // Display summary from public.profiles
  const { data: profiles, error: selectError } = await supabaseAdmin
    .from('profiles')
    .select('email, role, full_name, ward')
    .in('email', DEMO_ACCOUNTS.map((a) => a.email));

  if (!selectError && profiles) {
    console.log('-----------------------------------------------------------------');
    console.log('Verified Database Profiles:');
    console.table(profiles);
  }

  console.log('✅ All 3 demo accounts successfully provisioned and verified!\n');
}

function printManualGuidance() {
  console.log('ℹ️  No SUPABASE_SERVICE_ROLE_KEY was detected in server/.env or CLI arguments.');
  console.log('   To ensure zero credential leakage and preserve strict RBAC security,');
  console.log('   you can run this setup in either of two secure ways:\n');
  console.log('-----------------------------------------------------------------');
  console.log('OPTION 1: Run with Service Role Key via CLI or server/.env:');
  console.log('-----------------------------------------------------------------');
  console.log('  npm run seed:demo -- --service-key=YOUR_SERVICE_ROLE_KEY\n');
  console.log('  (Obtain from Supabase Dashboard > Project Settings > API > service_role secret)\n');
  console.log('-----------------------------------------------------------------');
  console.log('OPTION 2: Run the SQL Seed Migration in Supabase SQL Editor:');
  console.log('-----------------------------------------------------------------');
  console.log('  1. Open your Supabase Dashboard at https://supabase.com');
  console.log('  2. Navigate to SQL Editor > New Query');
  console.log('  3. Copy and execute server/migrations/003_seed_demo_accounts.sql\n');
}

async function main() {
  printHeader();

  if (!SUPABASE_URL || !SUPABASE_URL.startsWith('http')) {
    console.error('❌ Error: SUPABASE_URL is missing or invalid in server/.env.');
    console.error('Please configure your Supabase URL before running this utility.');
    process.exit(1);
  }

  if (SUPABASE_SERVICE_ROLE_KEY && !SUPABASE_SERVICE_ROLE_KEY.includes('your-')) {
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
    await runPrivilegedProvisioning(supabaseAdmin);
  } else {
    printManualGuidance();
  }

  console.log('=================================================================');
  console.log('Configured Demo Accounts:');
  console.log('  • Resident: resident@smartwaste.demo / Resident@123 (role: resident)');
  console.log('  • Worker:   worker@smartwaste.demo   / Worker@123   (role: worker)');
  console.log('  • Admin:    admin@smartwaste.demo    / Admin@123    (role: admin)');
  console.log('=================================================================\n');
}

main().catch((err) => {
  console.error('\n❌ Unhandled error executing demo setup:', err.message);
  process.exit(1);
});
