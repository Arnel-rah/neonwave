import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { User } from "../types/auth";
import { SettingsPanel } from "./SettingsPanel";

const apiMock = vi.hoisted(() => vi.fn<(path: string, init?: RequestInit) => Promise<unknown>>());

const authState = vi.hoisted(() => ({
  user: null as User | null,
  status: "authenticated" as "loading" | "authenticated" | "anonymous",
  setPublic: vi.fn<(isPublic: boolean) => Promise<void>>(),
  setImportsPrivate: vi.fn<(isPrivate: boolean) => Promise<void>>(),
  logout: vi.fn<() => Promise<void>>(),
  login: vi.fn(),
  register: vi.fn(),
  signup: vi.fn(),
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => authState,
}));

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: apiMock };
});

const baseUser: User = {
  id: 1,
  username: "nel",
  display_name: "Nel",
  avatar_url: null,
  is_public: true,
  imports_private: true,
};

function renderPanel(overrides: Partial<ComponentProps<typeof SettingsPanel>> = {}) {
  const props: ComponentProps<typeof SettingsPanel> = {
    open: true,
    onClose: vi.fn(),
    volume: 0.42,
    muted: false,
    shuffle: false,
    repeatMode: "OFF",
    onVolumeChange: vi.fn(),
    onToggleMute: vi.fn(),
    onToggleShuffle: vi.fn(),
    onCycleRepeat: vi.fn(),
    onLogin: vi.fn(),
    ...overrides,
  };
  return { ...render(<SettingsPanel {...props} />), props };
}

describe("SettingsPanel", () => {
  beforeEach(() => {
    authState.user = { ...baseUser };
    authState.status = "authenticated";
    authState.setPublic.mockReset();
    authState.setPublic.mockImplementation(async (isPublic) => {
      if (authState.user) authState.user = { ...authState.user, is_public: isPublic };
    });
    authState.setImportsPrivate.mockReset();
    authState.setImportsPrivate.mockImplementation(async (isPrivate) => {
      if (authState.user) authState.user = { ...authState.user, imports_private: isPrivate };
    });
    authState.logout.mockReset();
    authState.logout.mockResolvedValue(undefined);

    apiMock.mockReset();
    apiMock.mockImplementation(async (path) => {
      if (path === "/me/listenbrainz/tokens") return { items: [] };
      if (path === "/integrations/lastfm") {
        return { configured: false, connection: null, imported_scrobbles: 0 };
      }
      return undefined;
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("shows account, privacy, playback, and embedded import settings", async () => {
    renderPanel();

    expect(screen.getByRole("dialog", { name: "Settings" })).toBeTruthy();
    expect(screen.getByText("Nel")).toBeTruthy();
    expect(screen.getByText("@nel")).toBeTruthy();
    expect(screen.getByRole("link", { name: /View profile/i }).getAttribute("href")).toBe("/u/nel");

    expect(
      screen.getByRole("switch", { name: "Public profile" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(screen.getAllByRole("switch", { name: "Keep imported listens private" })).toHaveLength(
      1,
    );
    expect(screen.getByRole("heading", { name: "Scrobbling & imports" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "ListenBrainz" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Spotify" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Last.fm" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Integrations" })).toBeNull();

    expect(screen.getByLabelText("Volume")).toHaveProperty("value", "42");
    expect(screen.getByText("42%")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Change repeat mode" }).textContent).toContain("Off");
    await waitFor(() => expect(screen.getByText("No tokens yet.")).toBeTruthy());
  });

  it("updates both privacy preferences and reports failures", async () => {
    renderPanel();

    fireEvent.click(screen.getByRole("switch", { name: "Public profile" }));
    await waitFor(() => expect(authState.setPublic).toHaveBeenCalledWith(false));
    await waitFor(() =>
      expect(
        screen.getByRole("switch", { name: "Public profile" }).getAttribute("aria-checked"),
      ).toBe("false"),
    );

    fireEvent.click(screen.getByRole("switch", { name: "Keep imported listens private" }));
    await waitFor(() => expect(authState.setImportsPrivate).toHaveBeenCalledWith(false));
    await waitFor(() =>
      expect(
        screen
          .getByRole("switch", { name: "Keep imported listens private" })
          .getAttribute("aria-checked"),
      ).toBe("false"),
    );

    authState.setPublic.mockRejectedValueOnce(new Error("network down"));
    fireEvent.click(screen.getByRole("switch", { name: "Public profile" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Could not update settings. Please try again.",
    );
  });

  it("wires playback controls to the audio engine", () => {
    const { props, rerender } = renderPanel();

    fireEvent.change(screen.getByLabelText("Volume"), { target: { value: "70" } });
    expect(props.onVolumeChange).toHaveBeenCalledWith(0.7);

    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(props.onToggleMute).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("switch", { name: "Shuffle playback" }));
    expect(props.onToggleShuffle).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Change repeat mode" }));
    expect(props.onCycleRepeat).toHaveBeenCalledTimes(1);

    rerender(<SettingsPanel {...props} muted shuffle repeatMode="ONE" />);
    expect(screen.getByRole("button", { name: "Unmute" })).toBeTruthy();
    expect(screen.getByText("Muted")).toBeTruthy();
    expect(
      screen.getByRole("switch", { name: "Shuffle playback" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(screen.getByRole("button", { name: "Change repeat mode" }).textContent).toContain("One");
  });

  it("closes from the close button, backdrop, and Escape", () => {
    const { props } = renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);

    const backdrop = screen.getByRole("dialog").parentElement;
    expect(backdrop).not.toBeNull();
    fireEvent.mouseDown(backdrop!);
    expect(props.onClose).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(3);
  });

  it("shows guest prompts and signs in or out", async () => {
    authState.user = null;
    authState.status = "anonymous";
    const { props } = renderPanel();

    expect(screen.getByText(/browsing as a guest/i)).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Public profile" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Keep imported listens private" })).toBeNull();
    expect(
      screen.getByText(/Sign in to connect ListenBrainz, import Spotify history, or sync Last.fm/i),
    ).toBeTruthy();
    expect(apiMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(props.onLogin).toHaveBeenCalledTimes(1);

    cleanup();
    authState.user = { ...baseUser };
    authState.status = "authenticated";
    const signedIn = renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(authState.logout).toHaveBeenCalledTimes(1));
    expect(signedIn.props.onClose).toHaveBeenCalledTimes(1);
  });
});
