import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../utils/api';

export interface UserPrefs {
  diet?: 'veg' | 'egg' | 'non-veg';
  spiceLevel?: 'mild' | 'medium' | 'hot';
  allergies?: string;
  dailyBudget?: number;
  usualBreak?: string;
  defaultPickup?: string;
  notifyReady?: boolean;
  notifyQuietSlot?: boolean;
}

export interface AuthUser {
  id: string;
  role: 'student' | 'staff' | 'admin';
  name: string;
  rollNo: string | null;
  email: string;
  department: string | null;
  year: string | null;
  phone: string | null;
  outletId: string | null;
  prefs: UserPrefs;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  loginDemo: (role?: 'student' | 'staff' | 'admin', outletCode?: string) => Promise<AuthUser>;
  updateProfile: (patch: Partial<AuthUser>) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<{ user: AuthUser }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setStoredToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const loginDemo = useCallback(
    async (role: 'student' | 'staff' | 'admin' = 'student', outletCode?: string) => {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role, outletCode }),
      });
      setStoredToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const updateProfile = useCallback(async (patch: Partial<AuthUser>) => {
    const res = await apiFetch<{ user: AuthUser }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginDemo, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
