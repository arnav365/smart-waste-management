import { createClient } from '@supabase/supabase-js';
import { config, isSupabaseConfigured } from '../config/environment.js';

let supabaseClient = null;
let serviceRoleClient = null;

/**
 * Returns a configured Supabase client instance or null if credentials are unconfigured.
 * When a user JWT token is provided, returns a client scoped with the user's Authorization
 * Bearer header, allowing Supabase PostgREST to enforce PostgreSQL Row Level Security (RLS).
 *
 * @param {string|null} [token=null] - Optional user Bearer access token
 * @returns {import('@supabase/supabase-js').SupabaseClient|null}
 */
export const getSupabaseClient = (token = null) => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (token) {
    return createClient(config.supabase.url, config.supabase.anonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  if (!supabaseClient) {
    supabaseClient = createClient(config.supabase.url, config.supabase.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  return supabaseClient;
};

/**
 * Returns a privileged Supabase client configured with the service_role secret key.
 * This client bypasses PostgreSQL Row Level Security (RLS) and is strictly used
 * for trusted server-side operations (such as system notifications and audit records).
 * NEVER expose the service_role key to the frontend client.
 *
 * @returns {import('@supabase/supabase-js').SupabaseClient|null}
 */
export const getServiceRoleClient = () => {
  if (!config.supabase.url || !config.supabase.serviceRoleKey) {
    return null;
  }

  if (!serviceRoleClient) {
    serviceRoleClient = createClient(config.supabase.url, config.supabase.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  return serviceRoleClient;
};

