'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { clearProfileMeCache } from '@/lib/feed';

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
        clearProfileMeCache();
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', token);
          if (refreshToken) {
            localStorage.setItem('refresh_token', refreshToken);
          }
        }
        setIsAuthenticated(true);
      },
      logout: () => {
        clearProfileMeCache();
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
        }
        setIsAuthenticated(false);
      },
    }),
    [isAuthenticated]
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
