import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseClientConfigured } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Fetch linked user profile from public.profiles
  const fetchProfile = useCallback(async (userId, fallbackUser = null) => {
    if (!userId || !isSupabaseClientConfigured()) {
      return null;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        // If profile table doesn't have the record yet (e.g. slight trigger delay), use metadata fallback
        console.warn('Profile fetch warning (using user metadata fallback):', error.message);
        if (fallbackUser) {
          const fallbackProfile = {
            id: fallbackUser.id,
            email: fallbackUser.email,
            full_name: fallbackUser.user_metadata?.full_name || fallbackUser.email?.split('@')[0],
            role: fallbackUser.user_metadata?.role || 'resident',
            ward: fallbackUser.user_metadata?.ward || '',
            phone: fallbackUser.user_metadata?.phone || ''
          };
          setProfile(fallbackProfile);
          return fallbackProfile;
        }
        return null;
      }

      setProfile(data);
      return data;
    } catch (err) {
      console.error('Error fetching profile:', err);
      return null;
    }
  }, []);

  // Initialize session and subscribe to auth changes
  useEffect(() => {
    let isMounted = true;

    async function initializeAuth() {
      try {
        if (!isSupabaseClientConfigured()) {
          setLoading(false);
          return;
        }

        const { data: { session: initialSession }, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (isMounted) {
          setSession(initialSession);
          setUser(initialSession?.user || null);

          if (initialSession?.user) {
            await fetchProfile(initialSession.user.id, initialSession.user);
          }
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initializeAuth();

    // Listen for auth state events (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, USER_UPDATED)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!isMounted) return;

        setSession(currentSession);
        setUser(currentSession?.user || null);

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          if (currentSession?.user) {
            await fetchProfile(currentSession.user.id, currentSession.user);
          }
        } else if (event === 'SIGNED_OUT') {
          setProfile(null);
        }

        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, [fetchProfile]);

  // Sign In with email & password
  const signIn = async ({ email, password }) => {
    if (!isSupabaseClientConfigured()) {
      throw new Error('Supabase is not configured. Please ensure environment variables are set.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    if (data?.user) {
      setUser(data.user);
      setSession(data.session);
      const userProfile = await fetchProfile(data.user.id, data.user);
      return { user: data.user, session: data.session, profile: userProfile };
    }

    return data;
  };

  // Sign Up with profile metadata
  const signUp = async ({ email, password, fullName, role = 'resident', phone, ward, address }) => {
    if (!isSupabaseClientConfigured()) {
      throw new Error('Supabase is not configured. Please ensure environment variables are set.');
    }

    // Explicit client-side safety guard: Disallow setting 'admin' via public registration
    const safeRole = role === 'worker' ? 'worker' : 'resident';

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role: safeRole,
          phone: phone || '',
          ward: ward || '',
          address: address || ''
        }
      }
    });

    if (error) throw error;
    return data;
  };

  // Sign Out
  const signOut = async () => {
    try {
      if (isSupabaseClientConfigured()) {
        await supabase.auth.signOut();
      }
    } finally {
      setUser(null);
      setSession(null);
      setProfile(null);
    }
  };

  // Send Password Reset Email
  const resetPassword = async (email) => {
    if (!isSupabaseClientConfigured()) {
      throw new Error('Supabase is not configured. Please ensure environment variables are set.');
    }

    const redirectUrl = `${window.location.origin}/reset-password`;
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl
    });

    if (error) throw error;
    return data;
  };

  // Update Password (used on recovery flow)
  const updatePassword = async (newPassword) => {
    if (!isSupabaseClientConfigured()) {
      throw new Error('Supabase is not configured. Please ensure environment variables are set.');
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword
    });

    if (error) throw error;
    return data;
  };

  // Refresh current user profile
  const refreshProfile = async () => {
    if (user?.id) {
      return await fetchProfile(user.id, user);
    }
    return null;
  };

  // Active role resolution (database profile takes precedence, then user_metadata, default resident)
  const role = profile?.role || user?.user_metadata?.role || 'resident';

  const value = {
    user,
    session,
    profile,
    role,
    loading,
    isAuthenticated: Boolean(user),
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
    refreshProfile
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

