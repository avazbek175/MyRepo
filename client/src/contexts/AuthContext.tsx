import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { roleHasPermission, type Permission } from '@portfolio/shared';
import {
  api,
  ApiError,
  authApi,
  getAccessToken,
  refreshSession,
  setAccessToken,
  setSessionExpiredHandler,
} from '@/lib/api';
import type { AdminUser, AuthResponse } from '@/types/api';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  admin: AdminUser | null;
  status: AuthStatus;
  login: (payload: { email: string; password: string }) => Promise<AdminUser>;
  setup: (payload: { name: string; email: string; password: string; setupToken: string }) => Promise<AdminUser>;
  logout: () => Promise<void>;
  refreshAdmin: () => Promise<AdminUser | null>;
  setAdmin: (admin: AdminUser) => void;
  can: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEFAULT_TTL_SECONDS = 900;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdminState] = useState<AdminUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const timerRef = useRef<number | null>(null);
  const adminRef = useRef<AdminUser | null>(null);
  adminRef.current = admin;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const applySession = useCallback(
    (session: AuthResponse) => {
      setAccessToken(session.accessToken);
      setAdminState(session.admin);
      setStatus('authenticated');
      clearTimer();
      const ttl = (session.expiresIn ?? DEFAULT_TTL_SECONDS) * 1000;
      // Refresh shortly before the access token expires (keeps the cookie session alive).
      const delay = Math.max(15_000, ttl - 60_000);
      timerRef.current = window.setTimeout(() => {
        void refreshSession().then((next) => {
          if (next) {
            applySession(next);
          } else {
            setAccessToken(null);
            setAdminState(null);
            setStatus('guest');
          }
        });
      }, delay);
    },
    [clearTimer],
  );

  const clearSession = useCallback(() => {
    clearTimer();
    setAccessToken(null);
    setAdminState(null);
    setStatus('guest');
  }, [clearTimer]);

  // Silent refresh on boot: the HttpOnly cookie is exchanged for a fresh access token.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await refreshSession();
        if (cancelled) return;
        if (session) {
          applySession(session);
        } else {
          setStatus('guest');
        }
      } catch {
        if (!cancelled) setStatus('guest');
      }
    })();
    return () => {
      cancelled = true;
      clearTimer();
    };
  }, [applySession, clearTimer]);

  // When a request can no longer be authenticated, drop the local session.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearTimer();
      const wasAuthenticated = adminRef.current !== null;
      setAccessToken(null);
      setAdminState(null);
      setStatus('guest');
      if (wasAuthenticated) toast.error('Your session has expired. Please sign in again.');
    });
    return () => setSessionExpiredHandler(null);
  }, [clearTimer]);

  const login = useCallback(
    async (payload: { email: string; password: string }) => {
      const session = await authApi.login(payload);
      applySession(session);
      return session.admin;
    },
    [applySession],
  );

  const setup = useCallback(
    async (payload: { name: string; email: string; password: string; setupToken: string }) => {
      const session = await authApi.setup(payload);
      applySession(session);
      return session.admin;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    clearSession();
  }, [clearSession]);

  const refreshAdmin = useCallback(async () => {
    try {
      const res = await api.get<{ admin: AdminUser }>('/auth/me', { auth: true });
      setAdminState(res.admin);
      return res.admin;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) clearSession();
      return null;
    }
  }, [clearSession]);

  const setAdmin = useCallback((next: AdminUser) => setAdminState(next), []);

  const can = useCallback(
    (permission: Permission) => (admin ? roleHasPermission(admin.role, permission) : Boolean(getAccessToken()) && false),
    [admin],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ admin, status, login, setup, logout, refreshAdmin, setAdmin, can }),
    [admin, status, login, setup, logout, refreshAdmin, setAdmin, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
