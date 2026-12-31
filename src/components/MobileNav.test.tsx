import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BottomTabBar, MobileMoreSheet } from "./MobileNav";
import type { Track } from "../types/music";

const currentTrack: Track = {
  id: "track-1",
  number: "01",
  title: "Track One",
  artist: "Artist One",
  album: "Album One",
  year: "2026",
  duration: 180,
  coverUrl: "https://example.com/cover.jpg",
};

describe("BottomTabBar", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders primary tabs and marks the active section", () => {
    const onSelectSection = vi.fn();

    render(
      <BottomTabBar
        activeSection="HOME"
        moreOpen={false}
        onSelectSection={onSelectSection}
        onOpenMore={vi.fn()}
      />,
    );

    const home = screen.getByRole("button", { name: "Home" });
    expect(home.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("button", { name: "More" }).getAttribute("aria-current")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Discover" }));
    expect(onSelectSection).toHaveBeenCalledWith("BROWSE");
  });

  it("opens the more menu and highlights it for library sections", () => {
    const onOpenMore = vi.fn();

    render(
      <BottomTabBar
        activeSection="SAVED"
        moreOpen={false}
        onSelectSection={vi.fn()}
        onOpenMore={onOpenMore}
      />,
    );

    const more = screen.getByRole("button", { name: "More" });
    expect(more.getAttribute("aria-current")).toBe("page");

    fireEvent.click(more);
    expect(onOpenMore).toHaveBeenCalledTimes(1);
  });
});

describe("MobileMoreSheet", () => {
  afterEach(() => {
    cleanup();
  });

  it("selects a library section and closes the sheet", () => {
    const onSelectSection = vi.fn();
    const onClose = vi.fn();

    render(
      <MobileMoreSheet
        onClose={onClose}
        activeSection="HOME"
        onSelectSection={onSelectSection}
        currentTrack={currentTrack}
        isPlaying
        onOpenPlayer={vi.fn()}
        user={null}
        authStatus="anonymous"
        onLogin={vi.fn()}
        onLogout={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog", { name: "More menu" })).toBeTruthy();
    expect(screen.getByText("My library")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Recent/ }));
    expect(onSelectSection).toHaveBeenCalledWith("RECENT");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes with the close button and Escape, and shows guest sign in", () => {
    const onClose = vi.fn();
    const onLogin = vi.fn();

    render(
      <MobileMoreSheet
        onClose={onClose}
        activeSection="HOME"
        onSelectSection={vi.fn()}
        currentTrack={currentTrack}
        isPlaying
        onOpenPlayer={vi.fn()}
        user={null}
        authStatus="anonymous"
        onLogin={onLogin}
        onLogout={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  it("opens the current track player from the now playing row", () => {
    const onOpenPlayer = vi.fn();

    render(
      <MobileMoreSheet
        onClose={vi.fn()}
        activeSection="HOME"
        onSelectSection={vi.fn()}
        currentTrack={currentTrack}
        isPlaying
        onOpenPlayer={onOpenPlayer}
        user={null}
        authStatus="anonymous"
        onLogin={vi.fn()}
        onLogout={vi.fn()}
      />,
    );

    expect(screen.getByText("Now playing")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open player: Track One" }));
    expect(onOpenPlayer).toHaveBeenCalledTimes(1);
  });

  it("shows account actions for signed-in users", () => {
    const onLogout = vi.fn();

    render(
      <MobileMoreSheet
        onClose={vi.fn()}
        activeSection="HOME"
        onSelectSection={vi.fn()}
        currentTrack={currentTrack}
        isPlaying
        onOpenPlayer={vi.fn()}
        user={{
          id: 1,
          username: "ada",
          display_name: "Ada",
          avatar_url: null,
          is_public: true,
          imports_private: false,
        }}
        authStatus="authenticated"
        onLogin={vi.fn()}
        onLogout={onLogout}
      />,
    );

    expect(screen.getByRole("link", { name: "Profile" }).getAttribute("href")).toBe("/u/ada");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
