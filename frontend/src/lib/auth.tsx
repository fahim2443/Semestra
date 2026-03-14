'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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

  // Load profile from backend using Supabase access token
  const loadProfile = async (accessToken: string) => {
    try {
      const profile = await api.auth.getProfile(accessToken);
      setUser(profile);
    } catch (err: any) {
      // If 401 (not 429/rate-limited), the token might be expired – try refreshing once
      if (err?.status === 401 || err?.message?.includes('expired')) {
        try {
          const { data: { session: refreshed } } = await supabase.auth.refreshSession();
          if (refreshed?.access_token && refreshed.access_token !== accessToken) {
            const profile = await api.auth.getProfile(refreshed.access_token);
            setSession(refreshed);
            setUser(profile);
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
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/auth/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [user, loading, router, pathname]);

  return { user, loading };
}
