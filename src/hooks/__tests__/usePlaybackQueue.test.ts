import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Track } from "../../types/music";
import { usePlaybackQueue } from "../usePlaybackQueue";

function makeTrack(id: string, title = id): Track {
  return {
    id,
    number: "01",
    title,
    artist: "Artist",
    album: "Album",
    year: "2025",
    duration: 180,
    coverUrl: "https://example.com/cover.jpg",
    audioUrl: `blob:https://example.com/${id}`,
  };
}

describe("usePlaybackQueue", () => {
  const catalog = [makeTrack("t1"), makeTrack("t2"), makeTrack("t3"), makeTrack("t4")];

  it("initializes with the first track as current", () => {
    const { result } = renderHook(() => usePlaybackQueue(catalog));

    expect(result.current.currentIndex).toBe(0);
    expect(result.current.currentTrack?.id).toBe("t1");
    expect(result.current.upcomingTracks.map((t) => t.id)).toEqual(["t2", "t3", "t4"]);
    expect(result.current.shuffle).toBe(false);
    expect(result.current.repeatMode).toBe("OFF");
  });

  it("anchors current track when enabling shuffle and keeps a fixed seed", () => {
    const { result } = renderHook(() => usePlaybackQueue(catalog));

    act(() => {
      result.current.selectFromQueue(catalog[1], catalog);
    });
    expect(result.current.currentTrack?.id).toBe("t2");

    act(() => {
      result.current.toggleShuffle();
    });

    const seed = result.current.shuffleSeed;
    const shuffledIds = result.current.queue.map((t) => t.id);

    expect(result.current.shuffle).toBe(true);
    expect(seed).not.toBeNull();
    expect(result.current.currentTrack?.id).toBe("t2");
    expect(new Set(shuffledIds)).toEqual(new Set(["t1", "t2", "t3", "t4"]));

    act(() => {
      result.current.toggleShuffle();
    });
    expect(result.current.shuffle).toBe(false);
    expect(result.current.queue.map((t) => t.id)).toEqual(["t1", "t2", "t3", "t4"]);
    expect(result.current.currentTrack?.id).toBe("t2");
  });

  it("keeps the current queued track when toggling shuffle on and off", () => {
    const { result } = renderHook(() => usePlaybackQueue(catalog.slice(0, 2)));

    act(() => {
      result.current.enqueue(makeTrack("queued"));
    });
    act(() => {
      result.current.stepNext(true);
    });
    act(() => {
      result.current.stepNext(true);
    });
    expect(result.current.currentTrack?.id).toBe("queued");

    act(() => {
      result.current.toggleShuffle();
    });
    expect(result.current.shuffle).toBe(true);
    expect(result.current.currentTrack?.id).toBe("queued");

    act(() => {
      result.current.toggleShuffle();
    });
    expect(result.current.shuffle).toBe(false);
    expect(result.current.currentTrack?.id).toBe("queued");
    expect(result.current.queue.map((t) => t.id)).toEqual(["t1", "t2", "queued"]);
  });

  it("inserts a track right after current with playNext and deduplicates", () => {
    const { result } = renderHook(() => usePlaybackQueue(catalog));

    act(() => {
      result.current.playNext(catalog[3]);
    });

    expect(result.current.upcomingTracks.map((t) => t.id)).toEqual(["t4", "t2", "t3"]);
  });

  it("appends unique tracks with enqueue", () => {
    const { result } = renderHook(() => usePlaybackQueue(catalog.slice(0, 2)));

    act(() => {
      result.current.enqueue([makeTrack("t2"), makeTrack("t3"), makeTrack("t4")]);
    });

    expect(result.current.queue.map((t) => t.id)).toEqual(["t1", "t2", "t3", "t4"]);
  });

  it("removes queue items and adjusts currentIndex", () => {
    const { result } = renderHook(() => usePlaybackQueue(catalog));

    act(() => {
      result.current.selectFromQueue(catalog[2], catalog);
    });
    act(() => {
      result.current.removeAt(0);
    });

    expect(result.current.currentIndex).toBe(1);
    expect(result.current.currentTrack?.id).toBe("t3");
    expect(result.current.queue.map((t) => t.id)).toEqual(["t2", "t3", "t4"]);
  });

  it("cycles repeatMode and handles stepNext for OFF, ALL, and ONE", () => {
    const { result } = renderHook(() => usePlaybackQueue(catalog.slice(0, 2)));

    act(() => {
      result.current.stepNext(true);
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.stepNext(true)).toBeNull();

    act(() => {
      result.current.cycleRepeat();
    });
    expect(result.current.repeatMode).toBe("ALL");

    let wrapped: Track | null = null;
    act(() => {
      wrapped = result.current.stepNext(true);
    });
    expect((wrapped as Track | null)?.id).toBe("t1");
    expect(result.current.currentIndex).toBe(0);

    act(() => {
      result.current.cycleRepeat();
    });
    expect(result.current.repeatMode).toBe("ONE");

    let repeated: Track | null = null;
    act(() => {
      repeated = result.current.stepNext(true);
    });
    expect((repeated as Track | null)?.id).toBe("t1");
    expect(result.current.currentIndex).toBe(0);
  });
});
