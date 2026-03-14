'use client';

import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createSupabaseClient } from './supabase';
import { api } from '@/lib/api';
import { User } from '@/types';
import type { Session } from '@supabase/supabase-js';

const supabase = createSupabaseClient();

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<{ session: any }>;
  logout: () => void;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const retryTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);
  const authEventSeqRef = useRef(0);
  const authFailureBurstRef = useRef(0);
  const transientFailureBurstRef = useRef(0);
  const profilePauseUntilRef = useRef(0);
  const userRef = useRef<User | null>(null);
  const inFlightProfileRef = useRef<Promise<void> | null>(null);
  const inFlightProfileTokenRef = useRef<string | null>(null);
  const lastProfileTokenRef = useRef<string | null>(null);
  const lastProfileLoadedAtRef = useRef(0);
  const lastProfileAttemptAtRef = useRef(0);
  const PROFILE_DEDUPE_WINDOW_MS = 5000;
  const PROFILE_REFRESH_EVENT_MIN_INTERVAL_MS = 30000;
  const PROFILE_AUTH_FAILURE_PAUSE_MS = 30000;
  const PROFILE_TRANSIENT_FAILURE_PAUSE_MS = 60000;
  const isTransientError = (status?: number) => [429, 500, 502, 503, 504].includes(status || 0);
  const isAuthFailure = (status?: number) => status === 401 || status === 403;

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const scheduleProfileRetry = () => {
    if (typeof window === 'undefined') return;
    if (Date.now() < profilePauseUntilRef.current) return;
    if (retryTimerRef.current) return;
    if (retryCountRef.current >= 3) return;

    retryCountRef.current += 1;
    retryTimerRef.current = window.setTimeout(async () => {
      retryTimerRef.current = null;
      const { data: { session: latestSession } } = await supabase.auth.getSession();
      if (latestSession?.access_token) {
        await loadProfile(latestSession.access_token);
      }
    }, 1500);
  };

  // Load profile from backend using Supabase access token.
  // Dedupes same-token requests that happen in quick bursts from auth state events.
  const loadProfile = async (accessToken: string, options: { force?: boolean } = {}) => {
    const force = Boolean(options.force);
    const now = Date.now();

    if (!force && now < profilePauseUntilRef.current) {
      return;
    }

    if (!force) {
      if (inFlightProfileRef.current && inFlightProfileTokenRef.current === accessToken) {
        return inFlightProfileRef.current;
      }

      const recentlyLoadedSameToken =
        lastProfileTokenRef.current === accessToken &&
        Date.now() - lastProfileLoadedAtRef.current < PROFILE_DEDUPE_WINDOW_MS;

      if (recentlyLoadedSameToken) {
        return;
      }
    }

    const run = (async () => {
      try {
        lastProfileAttemptAtRef.current = Date.now();
        const profile = await api.auth.getProfile(accessToken);
        retryCountRef.current = 0;
        authFailureBurstRef.current = 0;
        transientFailureBurstRef.current = 0;
        profilePauseUntilRef.current = 0;
        lastProfileTokenRef.current = accessToken;
        lastProfileLoadedAtRef.current = Date.now();
        setUser(profile);
      } catch (err: any) {
        const status = typeof err?.status === 'number' ? err.status : undefined;

        // For auth failures, avoid forcing refresh loops from profile checks.
        // Supabase auto-refresh handles token refresh in the background.
        if (isAuthFailure(status) || err?.message?.includes('expired')) {
          const { data: { session: currentSession } } = await supabase.auth.getSession();
          if (currentSession?.access_token) {
            setSession(currentSession);
            authFailureBurstRef.current += 1;

            if (authFailureBurstRef.current >= 2) {
              profilePauseUntilRef.current = Date.now() + PROFILE_AUTH_FAILURE_PAUSE_MS;
              console.warn('Profile auth check failed repeatedly. Pausing profile retries for 30s.');
              return;
            }

            console.warn('Profile check returned auth failure but session still exists. Retrying...');
            scheduleProfileRetry();
            return;
          }

          setSession(null);
          setUser(null);
          return;
        }

        // Don't clear user on transient errors (429, 500, 503) — keep existing session
        if (typeof status !== 'number' || isTransientError(status)) {
          transientFailureBurstRef.current += 1;

          if (status === 429 || transientFailureBurstRef.current >= 2) {
            profilePauseUntilRef.current = Date.now() + PROFILE_TRANSIENT_FAILURE_PAUSE_MS;
            console.warn('Profile endpoint is rate-limited. Pausing profile checks for 60s.');
            return;
          }

          console.warn('Profile load transient error, keeping existing session:', status);
          scheduleProfileRetry();
          return;
        }

        // For non-auth backend responses (e.g. 404 from wrong API base),
        // keep existing session and avoid forced logout loops.
        if (!isAuthFailure(status)) {
          console.warn('Profile load non-auth error, keeping existing session:', status);
          scheduleProfileRetry();
          return;
        }

        setUser(null);
      }
    })();

    inFlightProfileRef.current = run;
    inFlightProfileTokenRef.current = accessToken;

    try {
      await run;
    } finally {
      if (inFlightProfileRef.current === run) {
        inFlightProfileRef.current = null;
        inFlightProfileTokenRef.current = null;
      }
    }
  };

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.access_token) {
        loadProfile(s.access_token).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      const eventSeq = ++authEventSeqRef.current;

      if (s?.access_token) {
        setSession(s);

        if (event === 'TOKEN_REFRESHED') {
          const attemptedRecently = Date.now() - lastProfileAttemptAtRef.current < PROFILE_REFRESH_EVENT_MIN_INTERVAL_MS;
          if (attemptedRecently) {
            return;
          }

          const profileFresh = Date.now() - lastProfileLoadedAtRef.current < PROFILE_REFRESH_EVENT_MIN_INTERVAL_MS;
          if (userRef.current && profileFresh) {
            return;
          }
        }

        loadProfile(s.access_token);
        return;
      }

      // Explicit sign-out should clear state immediately.
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        return;
      }

      // Some auth events can briefly emit a null session while storage catches up.
      // Re-check persisted session once before clearing user state to avoid redirect loops.
      void supabase.auth.getSession().then(({ data: { session: latestSession } }) => {
        // Ignore stale async results from older auth events.
        if (eventSeq !== authEventSeqRef.current) return;

        if (latestSession?.access_token) {
          setSession(latestSession);
          loadProfile(latestSession.access_token);
        } else {
          setSession(null);
          setUser(null);
        }
      });
    });

    return () => {
      subscription.unsubscribe();
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, []);

  const login = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message === 'Invalid login credentials') {
        throw new Error('Incorrect email or password. Please try again.');
      }
      throw new Error(error.message);
    }
  };

  const loginWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) throw new Error(error.message);
  };

  const register = async (email: string, password: string, displayName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: displayName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) throw new Error(error.message);
    // Return whether a session was created (email confirmation disabled)
    return { session: data.session };
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    if (error) throw new Error(error.message);
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    window.location.href = '/';
  };

  const refreshProfile = async () => {
    if (session?.access_token) {
      await loadProfile(session.access_token, { force: true });
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, login, loginWithGoogle, register, logout, resetPassword, updatePassword, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

/**
 * Use in any page that requires the user to be logged in.
 * Automatically redirects unauthenticated visitors to /auth/login
 * with a ?redirect= param so they come back after signing in.
 */
export function useRequireAuth() {
  const { user, session, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    // Cancel any pending redirect whenever auth state recovers.
    if (loading || user || session) {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      return;
    }

    // Add a short grace period and re-check persisted session to avoid
    // transient login loops caused by brief null-session events.
    let cancelled = false;

    redirectTimerRef.current = window.setTimeout(async () => {
      if (cancelled) return;
      redirectTimerRef.current = null;
      const supabase = createSupabaseClient();
      const { data: { session: latestSession } } = await supabase.auth.getSession();
      if (!latestSession && !cancelled) {
        router.replace(`/auth/login?redirect=${encodeURIComponent(pathname)}`);
      }
    }, 1200);

    return () => {
      cancelled = true;
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
    };
  }, [user, session, loading, router, pathname]);

  return { user, session, loading };
}
