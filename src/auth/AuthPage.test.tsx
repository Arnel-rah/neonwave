import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, loginUrl } from "../lib/api";
import { AuthPage } from "./AuthPage";

const authMock = vi.hoisted(() => ({
  status: "anonymous",
  login: vi.fn<(email: string, password: string) => Promise<void>>(),
  register:
    vi.fn<
      (
        username: string,
        email: string,
        password: string,
      ) => Promise<"authenticated" | "verification_required">
    >(),
  resendVerification: vi.fn<(email: string) => Promise<void>>(),
}));

vi.mock("./AuthContext", () => ({
  useAuth: () => authMock,
}));

describe("AuthPage", () => {
  beforeEach(() => {
    authMock.status = "anonymous";
    authMock.login.mockReset();
    authMock.register.mockReset();
    authMock.resendVerification.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("validates, submits login credentials, and shows API errors", async () => {
    render(<AuthPage />);

    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
    const submit = screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "not-an-email" } });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: " nel@example.com " } });
    expect(submit.disabled).toBe(false);

    authMock.login.mockRejectedValueOnce(
      new ApiError(401, "invalid_credentials", "invalid email or password"),
    );
    fireEvent.click(submit);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("invalid email or password");
    });
    expect(authMock.login).toHaveBeenCalledWith("nel@example.com", "correct horse battery");

    const githubLink = screen.getByRole("link", { name: "Continue with GitHub" });
    expect(githubLink.getAttribute("href")).toBe(loginUrl);

    fireEvent.click(screen.getByRole("tab", { name: "Register" }));
    expect(screen.getByRole("heading", { name: "Create account" })).toBeTruthy();
    expect(screen.getByLabelText("Username")).toBeTruthy();
    expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("registers an account and shows server validation errors", async () => {
    render(<AuthPage initialMode="register" />);

    expect(screen.getByRole("heading", { name: "Create account" })).toBeTruthy();
    const submit = screen.getByRole("button", { name: "Create account" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "Nel" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "nel@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "short" } });
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    expect(submit.disabled).toBe(false);

    authMock.register.mockRejectedValueOnce(
      new ApiError(422, "validation_failed", "email already registered"),
    );
    fireEvent.click(submit);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("email already registered");
    });
    expect(authMock.register).toHaveBeenCalledWith(
      "nel",
      "nel@example.com",
      "correct horse battery",
    );
  });

  it("asks for email verification after registration and allows resending", async () => {
    authMock.register.mockResolvedValueOnce("verification_required");
    authMock.resendVerification.mockResolvedValueOnce();
    render(<AuthPage initialMode="register" />);

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "nel" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "nel@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Check your inbox" })).toBeTruthy();
    });
    expect(screen.getByText("nel@example.com")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Continue with GitHub" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Verification email sent. Check your inbox.",
      );
    });
    expect(authMock.resendVerification).toHaveBeenCalledWith("nel@example.com");

    fireEvent.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });

  it("offers a resend action when login is blocked for an unverified email", async () => {
    authMock.login.mockRejectedValueOnce(
      new ApiError(403, "email_not_verified", "please verify your email address before signing in"),
    );
    authMock.resendVerification.mockResolvedValueOnce();
    render(<AuthPage />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "nel@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(
        "please verify your email address before signing in",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Resend verification email" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Verification email sent. Check your inbox.",
      );
    });
    expect(authMock.resendVerification).toHaveBeenCalledWith("nel@example.com");
  });
});
