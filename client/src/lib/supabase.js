import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseClientConfigured = () => {
  const lowerUrl = supabaseUrl.toLowerCase();
  const lowerKey = supabaseAnonKey.toLowerCase();

  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    !lowerUrl.includes('your-project') &&
    !lowerUrl.includes('placeholder') &&
    !lowerKey.includes('your-') &&
    !lowerKey.includes('placeholder')
  );
};

export const supabase = createClient(
  supabaseUrl || 'https://placeholder-smartwaste.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== 'undefined' ? window.localStorage : undefined
    }
  }
);

