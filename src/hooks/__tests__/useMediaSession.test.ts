import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Track } from "../../types/music";
import { useMediaSession } from "../useMediaSession";

const TRACK: Track = {
  id: "track-1",
  number: "01",
  title: "Neon Pulse",
  artist: "Synthwave Lab",
  album: "Night Drive",
  year: "2026",
  duration: 240,
  coverUrl: "https://example.com/neon.jpg",
};

describe("useMediaSession", () => {
  const setActionHandler = vi.fn();
  const setPositionState = vi.fn();

  class MockMediaMetadata {
    title?: string;
    artist?: string;
    album?: string;
    artwork?: MediaImage[];
    constructor(init: MediaMetadataInit) {
      Object.assign(this, init);
    }
  }

  beforeEach(() => {
    setActionHandler.mockReset();
    setPositionState.mockReset();

    vi.stubGlobal("MediaMetadata", MockMediaMetadata);
    Object.defineProperty(navigator, "mediaSession", {
      configurable: true,
      value: {
        metadata: null,
        playbackState: "none",
        setActionHandler,
        setPositionState,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("syncs metadata, playbackState, action handlers, and cleans up on unmount", () => {
    const onPlay = vi.fn();
    const onPause = vi.fn();
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onSeek = vi.fn();

    const { unmount } = renderHook(() =>
      useMediaSession({
        track: TRACK,
        isPlaying: true,
        currentTime: 42,
        duration: 240,
        onPlay,
        onPause,
        onPrev,
        onNext,
        onSeek,
      }),
    );

    expect(navigator.mediaSession.playbackState).toBe("playing");
    expect(navigator.mediaSession.metadata).toMatchObject({
      title: "Neon Pulse",
      artist: "Synthwave Lab",
      album: "Night Drive",
    });

    const registeredActions = setActionHandler.mock.calls.map(([action]) => action);
    expect(registeredActions).toContain("play");
    expect(registeredActions).toContain("pause");
    expect(registeredActions).toContain("previoustrack");
    expect(registeredActions).toContain("nexttrack");
    expect(registeredActions).toContain("seekto");

    const seekToCall = setActionHandler.mock.calls.find(([action]) => action === "seekto");
    seekToCall?.[1]?.({ action: "seekto", seekTime: 95 });
    expect(onSeek).toHaveBeenCalledWith(95);

    expect(setPositionState).toHaveBeenCalledWith({
      duration: 240,
      playbackRate: 1,
      position: 42,
    });

    unmount();

    const clearedCalls = setActionHandler.mock.calls.filter(([, handler]) => handler === null);
    expect(clearedCalls.length).toBeGreaterThanOrEqual(5);
  });

  it("keeps a positive playback rate when the player is paused", () => {
    const handlers = {
      onPlay: vi.fn(),
      onPause: vi.fn(),
      onPrev: vi.fn(),
      onNext: vi.fn(),
      onSeek: vi.fn(),
    };

    renderHook(() =>
      useMediaSession({
        track: TRACK,
        isPlaying: false,
        currentTime: 42,
        duration: 240,
        ...handlers,
      }),
    );

    expect(navigator.mediaSession.playbackState).toBe("paused");
    expect(setPositionState).toHaveBeenCalledWith({
      duration: 240,
      playbackRate: 1,
      position: 42,
    });
  });

  it("ignores media session calls rejected by the browser", () => {
    setActionHandler.mockImplementation(() => {
      throw new Error("Not supported");
    });
    setPositionState.mockImplementation(() => {
      throw new Error("Not supported");
    });

    expect(() =>
      renderHook(() =>
        useMediaSession({
          track: TRACK,
          isPlaying: true,
          currentTime: 42,
          duration: 240,
          onPlay: vi.fn(),
          onPause: vi.fn(),
          onPrev: vi.fn(),
          onNext: vi.fn(),
          onSeek: vi.fn(),
        }),
      ),
    ).not.toThrow();
  });
});
