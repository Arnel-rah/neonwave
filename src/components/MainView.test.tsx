import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MainView } from "./MainView";

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    status: "anonymous",
    setPublic: vi.fn(),
    setImportsPrivate: vi.fn(),
    logout: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    signup: vi.fn(),
  }),
}));

vi.mock("../profile/HomeSocial", () => ({
  HomeSocial: () => null,
}));

function renderMainView(overrides: Partial<ComponentProps<typeof MainView>> = {}) {
  const props: ComponentProps<typeof MainView> = {
    searchOpen: false,
    onToggleSearch: vi.fn(),
    searchQuery: "",
    onSearchChange: vi.fn(),
    searchableTracks: [],
    isPlaying: false,
    onSelectTrack: vi.fn(),
    onPlayHero: vi.fn(),
    userName: null,
    isAuthenticated: false,
    authStatus: "anonymous",
    onLogin: vi.fn(),
    onOpenFriends: vi.fn(),
    onLogout: vi.fn(),
    onImportFolder: vi.fn(),
    active: true,
    volume: 0.85,
    muted: false,
    shuffle: false,
    repeatMode: "OFF",
    onVolumeChange: vi.fn(),
    onToggleMute: vi.fn(),
    onToggleShuffle: vi.fn(),
    onCycleRepeat: vi.fn(),
    ...overrides,
  };
  return { ...render(<MainView {...props} />), props };
}

describe("MainView settings", () => {
  afterEach(() => {
    cleanup();
  });

  it("opens settings from the header action and closes it again", async () => {
    renderMainView();

    const trigger = screen.getByRole("button", { name: "Settings" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);

    expect(await screen.findByRole("dialog", { name: "Settings" })).toBeTruthy();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("hides the panel when the app is hidden behind a profile", async () => {
    const { rerender, props } = renderMainView();

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(await screen.findByRole("dialog", { name: "Settings" })).toBeTruthy();

    rerender(<MainView {...props} active={false} />);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
