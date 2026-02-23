'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { chatApi } from '@/lib/chat-api';
import { clearProfileMeCache } from '@/lib/feed';

/** Wipe every auth-related item from browser storage. */
const purgeStoredTokens = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  sessionStorage.removeItem('access_token');
  sessionStorage.removeItem('refresh_token');
};

/** Remove Authorization defaults from both axios instances. */
const purgeAxiosAuth = () => {
  delete api.defaults.headers.common.Authorization;
  delete chatApi.defaults.headers.common.Authorization;
};

type AuthContextValue = {
  isAuthenticated: boolean;
  login: (_token: string, _refreshToken?: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const readToken = () => {
  if (typeof window === 'undefined') {
    return null;
  }
  return localStorage.getItem('access_token');
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setIsAuthenticated(Boolean(readToken()));
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'access_token') {
        setIsAuthenticated(Boolean(event.newValue));
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated,
      login: (token: string, refreshToken?: string) => {
        // 1. Tear down any previous session completely
        clearProfileMeCache();
        queryClient.cancelQueries();
        queryClient.clear();
        purgeAxiosAuth();
        purgeStoredTokens();

        // 2. Store fresh tokens
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', token);
          if (refreshToken) {
            localStorage.setItem('refresh_token', refreshToken);
          }
        }

        // 3. Set new auth headers on both axios instances
        api.defaults.headers.common.Authorization = `Bearer ${token}`;
        chatApi.defaults.headers.common.Authorization = `Bearer ${token}`;
        setIsAuthenticated(true);
      },
      logout: () => {
        // 1. Clear all caches
        clearProfileMeCache();
        queryClient.cancelQueries();
        queryClient.clear();

        // 2. Remove tokens from storage and axios
        purgeAxiosAuth();
        purgeStoredTokens();

        setIsAuthenticated(false);
      },
    }),
    [isAuthenticated, queryClient]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
