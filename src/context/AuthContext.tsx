import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { authApi, GoogleLoginPayload, LoginPayload } from '@/api/authApi';
import {
  refreshAccessToken,
  registerUnauthorizedHandler,
  setAccessToken,
} from '@/api/client';
import type { UserProfile } from '@/types';

const AUTH_CHANNEL_NAME = 'civic_auth_channel';
const REPORT_DRAFT_STORAGE_KEY = 'civic_report_draft_v1';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<UserProfile>;
  loginWithGoogle: (payload: GoogleLoginPayload) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  markPasswordChanged: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const queryClient = useContext(QueryClientContext);

  const clearSessionCache = useCallback(() => {
    try {
      window.localStorage.removeItem(REPORT_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    if (queryClient) {
      void queryClient.cancelQueries();
      queryClient.clear();
    }
  }, [queryClient]);

  const clearSessionState = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    clearSessionCache();
  }, [clearSessionCache]);

  useEffect(() => {
    registerUnauthorizedHandler(clearSessionState);
    return () => registerUnauthorizedHandler(null);
  }, [clearSessionState]);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<{ type: string; userId?: string }>) => {
        if (event.data?.type === 'LOGOUT') {
          clearSessionState();
        } else if (event.data?.type === 'LOGIN') {
          clearSessionCache();
          void refreshAccessToken()
            .then((res) => setUser(res.user))
            .catch(() => clearSessionState());
        }
      };
      return () => {
        channel.close();
        channelRef.current = null;
      };
    }
    return undefined;
  }, [clearSessionState]);

  useEffect(() => {
    let cancelled = false;
    const initAuth = async () => {
      try {
        const res = await refreshAccessToken();
        if (!cancelled) {
          setUser(res.user);
        }
      } catch {
        if (!cancelled) {
          clearSessionState();
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };
    initAuth();
    return () => {
      cancelled = true;
    };
  }, [clearSessionState]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<UserProfile> => {
      const res = await authApi.login(payload);
      clearSessionCache();
      setAccessToken(res.accessToken);
      setUser(res.user);
      channelRef.current?.postMessage({ type: 'LOGIN', userId: res.user.id });
      return res.user;
    },
    [clearSessionCache]
  );

  const loginWithGoogle = useCallback(
    async (payload: GoogleLoginPayload): Promise<UserProfile> => {
      const res = await authApi.googleLogin(payload);
      clearSessionCache();
      setAccessToken(res.accessToken);
      setUser(res.user);
      channelRef.current?.postMessage({ type: 'LOGIN', userId: res.user.id });
      return res.user;
    },
    [clearSessionCache]
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
    } catch {
      // Clear local state regardless of server logout response
    } finally {
      clearSessionState();
      channelRef.current?.postMessage({ type: 'LOGOUT' });
    }
  }, [clearSessionState]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    const profile = await authApi.getMe();
    setUser(profile);
  }, []);

  const markPasswordChanged = useCallback(() => {
    setUser((prev) => (prev ? { ...prev, mustChangePassword: false } : null));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        login,
        loginWithGoogle,
        logout,
        refreshProfile,
        markPasswordChanged,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useOptionalAuth = (): AuthContextValue | undefined => useContext(AuthContext);

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
