import { createContext, useContext } from "react";

import type { User } from "../types/auth";

export type AuthStatus = "loading" | "authenticated" | "anonymous";
export type RegisterResult = "authenticated" | "verification_required";

export interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<RegisterResult>;
  resendVerification: (email: string) => Promise<void>;
  signup: (username: string) => Promise<void>;
  logout: () => Promise<void>;
  setPublic: (isPublic: boolean) => Promise<void>;
  setImportsPrivate: (isPrivate: boolean) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
