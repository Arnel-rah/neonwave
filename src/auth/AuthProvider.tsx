import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { ApiError, api } from "../lib/api";
import {
  clearSessionToken,
  clearSignupToken,
  getSignupToken,
  setSessionToken,
} from "../lib/session";
import type { User } from "../types/auth";
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
  type RegisterResult,
} from "./AuthContext";

type AuthResponse = User & { session?: string; verification_required?: boolean };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    let cancelled = false;
    api<User>("/me")
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus("authenticated");
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          clearSessionToken();
        }
        if (cancelled) return;
        setUser(null);
        setStatus("anonymous");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const acceptSession = useCallback((response: AuthResponse) => {
    const { session, ...me } = response;
    if (session) setSessionToken(session);
    clearSignupToken();
    setUser(me);
    setStatus("authenticated");
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      acceptSession(response);
    },
    [acceptSession],
  );

  const register = useCallback(
    async (username: string, email: string, password: string): Promise<RegisterResult> => {
      const response = await api<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, email, password }),
      });
      if (response.verification_required) return "verification_required";
      acceptSession(response);
      return "authenticated";
    },
    [acceptSession],
  );

  const resendVerification = useCallback(async (email: string) => {
    await api<{ status: string }>("/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }, []);

  const signup = useCallback(
    async (username: string) => {
      const signupToken = getSignupToken();
      const response = await api<AuthResponse>("/auth/signup", {
        method: "POST",
        headers: signupToken ? { Authorization: `Bearer ${signupToken}` } : undefined,
        body: JSON.stringify({ username }),
      });
      acceptSession(response);
    },
    [acceptSession],
  );

  const logout = useCallback(async () => {
    try {
      await api<void>("/auth/logout", { method: "POST" });
    } finally {
      clearSessionToken();
      clearSignupToken();
      setUser(null);
      setStatus("anonymous");
    }
  }, []);

  const setPublic = useCallback(async (isPublic: boolean) => {
    const me = await api<User>("/me", {
      method: "PATCH",
      body: JSON.stringify({ is_public: isPublic }),
    });
    setUser(me);
  }, []);

  const setImportsPrivate = useCallback(async (isPrivate: boolean) => {
    const me = await api<User>("/me", {
      method: "PATCH",
      body: JSON.stringify({ imports_private: isPrivate }),
    });
    setUser(me);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login,
      register,
      resendVerification,
      signup,
      logout,
      setPublic,
      setImportsPrivate,
    }),
    [
      user,
      status,
      login,
      register,
      resendVerification,
      signup,
      logout,
      setPublic,
      setImportsPrivate,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
