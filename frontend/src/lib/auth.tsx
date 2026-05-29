'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  googleProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
  firebaseUpdatePassword,
  updateProfile,
  FirebaseUser,
} from './firebase';
import { api, setCachedAccessToken, markAuthReady } from '@/lib/api';
import { User } from '@/types';

// Firebase session type
interface FirebaseSession {
  access_token: string;
  user: FirebaseUser;
}

interface AuthContextType {
  user: User | null;
  session: FirebaseSession | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<{ session: any }>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<FirebaseSession | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const inFlightProfiles = useRef<Map<string, Promise<void>>>(new Map());
  const lastProfileLoadAt = useRef<Map<string, number>>(new Map());

  // Load profile from backend using Firebase ID token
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
        // If 401, try refreshing the token once
        if (err?.status === 401 || err?.message?.includes('expired')) {
          try {
            const currentUser = auth.currentUser;
            if (currentUser) {
              const newToken = await currentUser.getIdToken(true); // Force refresh
              if (newToken && newToken !== accessToken) {
                const profile = await api.auth.getProfile(newToken);
                setSession({ access_token: newToken, user: currentUser });
                setCachedAccessToken(newToken);
                setUser(profile);
                lastProfileLoadAt.current.set(newToken, Date.now());
                return;
              }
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
        // Persistent auth failure — clear session so useRequireAuth redirects properly
        setSession(null);
        setCachedAccessToken(null);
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
    // Clean up OAuth params from URL after auth completes
    const cleanupOAuthParams = () => {
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        const hasOAuthParams = url.searchParams.has('code') || 
                               url.searchParams.has('state') ||
                               url.searchParams.has('verified');
        if (hasOAuthParams) {
          url.searchParams.delete('code');
          url.searchParams.delete('state');
          url.searchParams.delete('verified');
          window.history.replaceState({}, document.title, url.pathname + url.search);
        }
      }
    };

    // Handle redirect result from Google OAuth
    getRedirectResult(auth).catch((error) => {
      console.error('Google redirect error:', error);
    });

    // Listen for Firebase auth state changes
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          const newSession: FirebaseSession = { access_token: token, user: fbUser };
          setSession(newSession);
          setCachedAccessToken(token);
          await loadProfile(token);
          // Clean up URL after successful auth
          cleanupOAuthParams();
        } catch (err) {
          console.error('Error getting Firebase token:', err);
          setSession(null);
          setCachedAccessToken(null);
          setUser(null);
        }
      } else {
        setSession(null);
        setCachedAccessToken(null);
        setUser(null);
      }
      
      setLoading(false);
      markAuthReady(); // Signal that Firebase auth check is complete
    });

    // Set up token refresh listener
    // Firebase automatically refreshes tokens, but we need to update our cached token
    const tokenRefreshInterval = setInterval(async () => {
      const currentUser = auth.currentUser;
      if (currentUser) {
        try {
          const token = await currentUser.getIdToken();
          setCachedAccessToken(token);
          setSession({ access_token: token, user: currentUser });
        } catch (err) {
          console.error('Token refresh error:', err);
        }
      }
    }, 10 * 60 * 1000); // Refresh every 10 minutes

    return () => {
      unsubscribe();
      clearInterval(tokenRefreshInterval);
    };
  }, []);

  const login = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
        throw new Error('Incorrect email or password. Please try again.');
      }
      throw new Error(error.message);
    }
  };

  const loginWithGoogle = async () => {
    try {
      // Use redirect instead of popup to avoid COOP issues
      await signInWithRedirect(auth, googleProvider);
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        throw new Error('Sign-in popup was closed. Please try again.');
      }
      throw new Error(error.message);
    }
  };

  const register = async (email: string, password: string, displayName: string) => {
    try {
      const { user: newUser } = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update the user's display name
      await updateProfile(newUser, { displayName });
      
      // Get the token for the new session
      const token = await newUser.getIdToken();
      
      // Immediately update state so subsequent API calls are authenticated
      const newSession: FirebaseSession = { access_token: token, user: newUser };
      setSession(newSession);
      setFirebaseUser(newUser);
      setCachedAccessToken(token);
      await loadProfile(token);
      
      return { session: newSession };
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        throw new Error('An account with this email already exists.');
      }
      if (error.code === 'auth/weak-password') {
        throw new Error('Password should be at least 6 characters.');
      }
      throw new Error(error.message);
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const updatePassword = async (newPassword: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No user is currently signed in.');
    }
    try {
      await firebaseUpdatePassword(currentUser, newPassword);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setSession(null);
    setFirebaseUser(null);
    setCachedAccessToken(null);
    window.location.href = '/';
  };

  const refreshProfile = async () => {
    if (session?.access_token) {
      await loadProfile(session.access_token);
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, firebaseUser, loading, login, loginWithGoogle, register, logout, resetPassword, updatePassword, refreshProfile }}>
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
    // Redirect only when there is no active Firebase session.
    // User profile may be temporarily unavailable (e.g. 429/503) during login.
    if (!loading && !session) {
      router.replace(`/auth/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [session, loading, router, pathname]);

  return { user, loading };
}
