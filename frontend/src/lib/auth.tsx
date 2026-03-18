'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createSupabaseClient } from './supabase';
import { api, setCachedAccessToken } from '@/lib/api';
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
  const inFlightProfiles = useRef<Map<string, Promise<void>>>(new Map());
  const lastProfileLoadAt = useRef<Map<string, number>>(new Map());

  // Load profile from backend using Supabase access token
  const loadProfile = async (accessToken: string) => {
    const now = Date.now();
    const lastRun = lastProfileLoadAt.current.get(accessToken) || 0;
    const cooldownMs = 800;

    // Dedupe rapid duplicate calls for the same token.
    if (now - lastRun < cooldownMs) {
      const pending = inFlightProfiles.current.get(accessToken);
      if (pending) {
        await pending;
      }
      return;
    }

    const pending = inFlightProfiles.current.get(accessToken);
    if (pending) {
      await pending;
      return;
    }

    const task = (async () => {
      try {
        const profile = await api.auth.getProfile(accessToken);
        setUser(profile);
        lastProfileLoadAt.current.set(accessToken, Date.now());
      } catch (err: any) {
        // If 401 (not 429/rate-limited), the token might be expired – try refreshing once
        if (err?.status === 401 || err?.message?.includes('expired')) {
          try {
            const { data: { session: refreshed } } = await supabase.auth.refreshSession();
            if (refreshed?.access_token && refreshed.access_token !== accessToken) {
              const profile = await api.auth.getProfile(refreshed.access_token);
              setSession(refreshed);
              setUser(profile);
              lastProfileLoadAt.current.set(refreshed.access_token, Date.now());
              return;
            }
          } catch {
            // Refresh also failed — genuinely logged out
          }
        }
        // Don't clear user on transient errors (429, 500, 503) — keep existing session
        if (err?.status === 429 || err?.status === 500 || err?.status === 503) {
          console.warn('Profile load transient error, keeping existing session:', err?.status);
          return;
        }
        setUser(null);
      }
    })();

    inFlightProfiles.current.set(accessToken, task);
    try {
      await task;
    } finally {
      inFlightProfiles.current.delete(accessToken);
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
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Keep the API client's cached token in sync
      setCachedAccessToken(s?.access_token || null);
      if (s?.access_token) {
        loadProfile(s.access_token);
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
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
      await loadProfile(session.access_token);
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

  useEffect(() => {
    // Redirect only when there is no active Supabase session.
    // User profile may be temporarily unavailable (e.g. 429/503) during login.
    if (!loading && !session) {
      router.replace(`/auth/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [session, loading, router, pathname]);

  return { user, loading };
}
