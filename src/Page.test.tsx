import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Page } from "./Page";

vi.mock("./App", () => ({
  default: () => <div>Main application</div>,
}));

vi.mock("./auth/AuthPage", () => ({
  AuthPage: ({ initialMode }: { initialMode?: string }) => (
    <div>Auth page: {initialMode ?? "login"}</div>
  ),
}));

vi.mock("./auth/ChooseUsername", () => ({
  ChooseUsername: () => <div>Choose username page</div>,
}));

vi.mock("./profile/ProfilePage", () => ({
  ProfilePage: ({ username }: { username: string }) => <div>Profile: {username}</div>,
}));

describe("Page routing", () => {
  afterEach(() => {
    cleanup();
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
});
