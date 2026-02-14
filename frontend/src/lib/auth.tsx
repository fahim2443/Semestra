'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '@/lib/api';
import { User } from '@/types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<string>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('semestra_token');
    if (savedToken) {
      setToken(savedToken);
      api.auth.getProfile()
        .then(setUser)
        .catch(() => {
          localStorage.removeItem('semestra_token');
          setToken(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email: string, password: string) => {
    const result = await api.auth.login({ email, password });
    localStorage.setItem('semestra_token', result.token);
    setToken(result.token);
    setUser(result.user);
  };

  const register = async (email: string, password: string, displayName: string) => {
    const result = await api.auth.register({ email, password, displayName });
    return result.userId;
  };

  const logout = () => {
    localStorage.removeItem('semestra_token');
    setToken(null);
    setUser(null);
  };

  const refreshProfile = async () => {
    const profile = await api.auth.getProfile();
    setUser(profile);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
