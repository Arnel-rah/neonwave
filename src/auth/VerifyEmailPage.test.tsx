import { StrictMode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../lib/api";
import { VerifyEmailPage } from "./VerifyEmailPage";

const apiMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: apiMock };
});

describe("VerifyEmailPage", () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState(null, "", "/");
  });

  it("verifies the token from the URL and confirms the account", async () => {
    window.history.replaceState(null, "", "/verify-email?token=abc123");
    apiMock.mockResolvedValueOnce({ username: "nel" });

    render(
      <StrictMode>
        <VerifyEmailPage />
      </StrictMode>,
    );
    expect(screen.getByRole("status").textContent).toBe("Verifying email");

    expect(
      await screen.findByText("@nel, your email address is confirmed. You can sign in now."),
    ).toBeTruthy();
    expect(apiMock).toHaveBeenCalledTimes(1);
    expect(apiMock).toHaveBeenCalledWith("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token: "abc123" }),
    });
    expect(screen.getByRole("link", { name: "Continue to sign in" }).getAttribute("href")).toBe(
      "/login",
    );
  });

  it("shows API errors for expired or invalid tokens", async () => {
    window.history.replaceState(null, "", "/verify-email?token=expired");
    apiMock.mockRejectedValueOnce(
      new ApiError(422, "validation_failed", "invalid or expired verification token"),
    );

    render(<VerifyEmailPage />);

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("invalid or expired verification token");
    expect(screen.getByText(/request a fresh verification link/i)).toBeTruthy();
  });

  it("shows an error without calling the API when the token is missing", () => {
    window.history.replaceState(null, "", "/verify-email");
    render(<VerifyEmailPage />);

    expect(screen.getByRole("alert").textContent).toBe("Verification token is missing.");
    expect(apiMock).not.toHaveBeenCalled();
  });
});
