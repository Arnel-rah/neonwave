import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { api } from "../lib/api";
import type { User } from "../types/auth";
import { AuthContext, type AuthContextValue, type AuthStatus } from "./AuthContext";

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
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setStatus("anonymous");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signup = useCallback(async (username: string) => {
    const me = await api<User>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ username }),
    });
    setUser(me);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    await api<void>("/auth/logout", { method: "POST" });
    setUser(null);
    setStatus("anonymous");
  }, []);

  const setPublic = useCallback(async (isPublic: boolean) => {
    const me = await api<User>("/me", {
      method: "PATCH",
      body: JSON.stringify({ is_public: isPublic }),
    });
    setUser(me);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, signup, logout, setPublic }),
    [user, status, signup, logout, setPublic],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
