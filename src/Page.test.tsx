import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Page } from "./Page";

vi.mock("./App", () => ({
  default: () => (
    <div data-testid="app-root">
      <span>Main application</span>
      <a href="/u/nel">Open profile</a>
    </div>
  ),
}));

vi.mock("./auth/AuthPage", () => ({
  AuthPage: ({ initialMode }: { initialMode?: string }) => (
    <div>Auth page: {initialMode ?? "login"}</div>
  ),
}));

vi.mock("./auth/ChooseUsername", () => ({
  ChooseUsername: () => <div>Choose username page</div>,
}));

vi.mock("./auth/VerifyEmailPage", () => ({
  VerifyEmailPage: () => <div>Verify email page</div>,
}));

vi.mock("./profile/ProfilePage", () => ({
  ProfilePage: ({ username }: { username: string }) => (
    <div>
      <span>Profile: {username}</span>
      <a href="/">Back to app</a>
    </div>
  ),
}));

describe("Page routing", () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState(null, "", "/");
  });

  it("renders the main app for the root and unknown paths", () => {
    const { rerender } = render(<Page pathname="/" />);
    expect(screen.getByText("Main application")).toBeTruthy();

    rerender(<Page pathname="/library" />);
    expect(screen.getByText("Main application")).toBeTruthy();
  });

  it("renders login and register routes", async () => {
    const { rerender } = render(<Page pathname="/login" />);
    expect(await screen.findByText("Auth page: login")).toBeTruthy();

    rerender(<Page pathname="/register/" />);
    expect(await screen.findByText("Auth page: register")).toBeTruthy();
  });

  it("renders the email verification route", async () => {
    render(<Page pathname="/verify-email" />);
    expect(await screen.findByText("Verify email page")).toBeTruthy();
  });

  it("renders the username onboarding route", async () => {
    render(<Page pathname="/choose-username" />);
    expect(await screen.findByText("Choose username page")).toBeTruthy();
  });

  it("renders profile routes with lowercase usernames", async () => {
    render(<Page pathname="/u/Nel_01" />);
    expect(await screen.findByText("Profile: nel_01")).toBeTruthy();
  });

  it("falls back to the main app for malformed profile paths", () => {
    render(<Page pathname="/u/bad%20name" />);
    expect(screen.getByText("Main application")).toBeTruthy();
  });

  it("keeps the main app mounted while visiting a profile and navigating back", async () => {
    window.history.replaceState(null, "", "/");
    render(<Page />);
    const appRoot = screen.getByTestId("app-root");
    expect(appRoot.parentElement?.className).toBe("");

    fireEvent.click(screen.getByRole("link", { name: "Open profile" }));

    expect(await screen.findByText("Profile: nel")).toBeTruthy();
    expect(window.location.pathname).toBe("/u/nel");
    expect(screen.getByTestId("app-root")).toBe(appRoot);
    expect(appRoot.parentElement?.className).toBe("hidden");

    fireEvent.click(screen.getByRole("link", { name: "Back to app" }));

    expect(screen.queryByText("Profile: nel")).toBeNull();
    expect(window.location.pathname).toBe("/");
    expect(screen.getByTestId("app-root")).toBe(appRoot);
    expect(appRoot.parentElement?.className).toBe("");
  });
});
