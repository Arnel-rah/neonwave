import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, loginUrl } from "../lib/api";
import { AuthPage } from "./AuthPage";

const authMock = vi.hoisted(() => ({
  status: "anonymous",
  login: vi.fn<(email: string, password: string) => Promise<void>>(),
  register: vi.fn<(username: string, email: string, password: string) => Promise<void>>(),
}));

vi.mock("./AuthContext", () => ({
  useAuth: () => authMock,
}));

describe("AuthPage", () => {
  beforeEach(() => {
    authMock.status = "anonymous";
    authMock.login.mockReset();
    authMock.register.mockReset();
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

    fireEvent.click(screen.getByRole("tab", { name: "Create account" }));
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeTruthy();
    expect(screen.getByLabelText("Username")).toBeTruthy();
    expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("registers an account and shows server validation errors", async () => {
    render(<AuthPage initialMode="register" />);

    expect(screen.getByRole("heading", { name: "Create your account" })).toBeTruthy();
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
});
