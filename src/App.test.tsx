import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";

const audioEngineMock = vi.hoisted(() => {
  const togglePlay = vi.fn();
  const selectTrack = vi.fn();

  return {
    togglePlay,
    selectTrack,
    state: {
      queue: [],
      currentIndex: 0,
      currentTrack: {
        id: "track-1",
        number: "01",
        title: "Hero Track",
        artist: "Artist",
        album: "Album",
        year: "2026",
        duration: 180,
        coverUrl: "https://example.com/cover.jpg",
        audioUrl: "blob:https://example.com/track-1",
      },
      nextSongs: [],
      isPlaying: true,
      currentTime: 0,
      duration: 180,
      volume: 0.85,
      muted: false,
      shuffle: false,
      shuffleSeed: null,
      repeatMode: "OFF" as const,
      audioElement: { paused: false },
      togglePlay,
      selectTrack,
      next: vi.fn(),
      prev: vi.fn(),
      seek: vi.fn(),
      setVolume: vi.fn(),
      toggleMute: vi.fn(),
      toggleShuffle: vi.fn(),
      cycleRepeat: vi.fn(),
      playNext: vi.fn(),
      enqueue: vi.fn(),
      removeAt: vi.fn(),
      syncCatalog: vi.fn(),
      playTrack: vi.fn(),
    },
  };
});

vi.mock("./auth/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    status: "anonymous",
    logout: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    signup: vi.fn(),
    setPublic: vi.fn(),
    setImportsPrivate: vi.fn(),
  }),
}));

vi.mock("./hooks/useAudioEngine", () => ({
  useAudioEngine: () => audioEngineMock.state,
}));

vi.mock("./components/Sidebar", () => ({
  Sidebar: () => null,
}));

vi.mock("./components/MobileNav", () => ({
  BottomTabBar: () => null,
  MobileMoreSheet: () => null,
}));

vi.mock("./components/MainView", () => ({
  MainView: ({
    onPlayHero,
    onToggleMute,
    onCycleRepeat,
    repeatMode,
  }: {
    onPlayHero: () => void;
    onToggleMute: () => void;
    onCycleRepeat: () => void;
    repeatMode: string;
  }) => (
    <>
      <button type="button" onClick={onPlayHero}>
        Hero action
      </button>
      <button type="button" onClick={onToggleMute}>
        Settings mute
      </button>
      <button type="button" onClick={onCycleRepeat}>
        Settings repeat {repeatMode}
      </button>
    </>
  ),
}));

vi.mock("./components/PlayerPanel", () => ({
  PlayerPanel: () => null,
  MobileMiniPlayer: () => null,
  MobilePlayerSheet: () => null,
}));

describe("hero playback", () => {
  beforeEach(() => {
    audioEngineMock.state.isPlaying = true;
    audioEngineMock.state.audioElement = { paused: false };
  });

  afterEach(() => {
    cleanup();
  });

  it("does not pause when the hero action is clicked twice while playing", () => {
    render(<App />);

    const button = screen.getByRole("button", { name: "Hero action" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(audioEngineMock.togglePlay).not.toHaveBeenCalled();
  });

  it("starts playback when the hero track is paused", () => {
    audioEngineMock.state.isPlaying = false;
    audioEngineMock.state.audioElement = { paused: true };

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Hero action" }));

    expect(audioEngineMock.togglePlay).toHaveBeenCalledTimes(1);
  });

  it("passes the playback settings and handlers to the main view", () => {
    render(<App />);

    expect(screen.getByRole("button", { name: "Settings repeat OFF" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Settings mute" }));
    fireEvent.click(screen.getByRole("button", { name: "Settings repeat OFF" }));

    expect(audioEngineMock.state.toggleMute).toHaveBeenCalledTimes(1);
    expect(audioEngineMock.state.cycleRepeat).toHaveBeenCalledTimes(1);
  });

  it("does not pause when React state lags behind audio already playing", () => {
    audioEngineMock.state.isPlaying = false;
    audioEngineMock.state.audioElement = { paused: false };

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Hero action" }));

    expect(audioEngineMock.togglePlay).not.toHaveBeenCalled();
  });
});
