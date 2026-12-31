import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearSessionToken,
  clearSignupToken,
  getSessionToken,
  getSignupToken,
  setSignupToken,
} from "../lib/session";
import { useAuth } from "./AuthContext";
import { AuthProvider } from "./AuthProvider";

const apiMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/api", () => ({
  api: apiMock,
  ApiError: class ApiError extends Error {
    status: number;
    code: string;

    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
}));

const user = {
  id: 7,
  username: "nel",
  display_name: null,
  avatar_url: null,
  is_public: true,
  imports_private: true,
};

function Probe() {
  const {
    status,
    user: currentUser,
    login,
    register,
    resendVerification,
    setImportsPrivate,
  } = useAuth();
  const [registerResult, setRegisterResult] = useState("idle");
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="username">{currentUser?.username ?? "none"}</span>
      <span data-testid="imports-private">{String(currentUser?.imports_private ?? true)}</span>
      <span data-testid="register-result">{registerResult}</span>
      <button type="button" onClick={() => void login("nel@example.com", "correct horse battery")}>
        login
      </button>
      <button
        type="button"
        onClick={() =>
          void register("nel", "nel@example.com", "correct horse battery").then(setRegisterResult)
        }
      >
        register
      </button>
      <button type="button" onClick={() => void resendVerification("nel@example.com")}>
        resend
      </button>
      <button
        type="button"
        onClick={() => void setImportsPrivate(!(currentUser?.imports_private ?? true))}
      >
        toggle imports
      </button>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    apiMock.mockReset();
    clearSessionToken();
    clearSignupToken();
    apiMock.mockImplementation((path: string) => {
      if (path === "/me") return new Promise(() => {});
      if (path === "/auth/login" || path === "/auth/register") {
        return Promise.resolve({ ...user, session: "session-1" });
      }
      return Promise.reject(new Error(`unexpected path: ${path}`));
    });
  });

  afterEach(() => {
    cleanup();
    clearSessionToken();
    clearSignupToken();
  });

  it("logs in with email and stores the returned session", async () => {
    setSignupToken("pending-signup");
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "login" }));

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("authenticated");
    });
    expect(apiMock).toHaveBeenCalledWith("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "nel@example.com",
        password: "correct horse battery",
      }),
    });
    expect(getSessionToken()).toBe("session-1");
    expect(getSignupToken()).toBeNull();
    expect(screen.getByTestId("username").textContent).toBe("nel");
  });

  it("registers with username, email, and password", async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "register" }));

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("authenticated");
    });
    expect(apiMock).toHaveBeenCalledWith("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        username: "nel",
        email: "nel@example.com",
        password: "correct horse battery",
      }),
    });
    expect(getSessionToken()).toBe("session-1");
    expect(screen.getByTestId("username").textContent).toBe("nel");
  });

  it("stays anonymous when registration requires email verification", async () => {
    apiMock.mockImplementation((path: string) => {
      if (path === "/me") return new Promise(() => {});
      if (path === "/auth/register") {
        return Promise.resolve({ ...user, verification_required: true });
      }
      return Promise.reject(new Error(`unexpected path: ${path}`));
    });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "register" }));

    await waitFor(() => {
      expect(screen.getByTestId("register-result").textContent).toBe("verification_required");
    });
    expect(screen.getByTestId("status").textContent).toBe("loading");
    expect(screen.getByTestId("username").textContent).toBe("none");
    expect(getSessionToken()).toBeNull();
  });

  it("requests a new verification email", async () => {
    apiMock.mockImplementation((path: string) => {
      if (path === "/me") return new Promise(() => {});
      if (path === "/auth/resend-verification") return Promise.resolve({ status: "sent" });
      return Promise.reject(new Error(`unexpected path: ${path}`));
    });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "resend" }));

    await waitFor(() => {
      expect(apiMock).toHaveBeenCalledWith("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: "nel@example.com" }),
      });
    });
  });

  it("updates the imported listens privacy preference", async () => {
    apiMock.mockImplementation((path: string, init?: RequestInit) => {
      if (path === "/me" && init?.method === "PATCH") {
        return Promise.resolve({ ...user, imports_private: false });
      }
      if (path === "/me") return new Promise(() => {});
      if (path === "/auth/login") {
        return Promise.resolve({ ...user, session: "session-1" });
      }
      return Promise.reject(new Error(`unexpected path: ${path}`));
    });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => {
      expect(screen.getByTestId("imports-private").textContent).toBe("true");
    });

    fireEvent.click(screen.getByRole("button", { name: "toggle imports" }));

    await waitFor(() => {
      expect(screen.getByTestId("imports-private").textContent).toBe("false");
    });
    expect(apiMock).toHaveBeenCalledWith("/me", {
      method: "PATCH",
      body: JSON.stringify({ imports_private: false }),
    });
  });
});
