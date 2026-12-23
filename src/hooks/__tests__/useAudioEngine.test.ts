import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Track } from "../../types/music";
import { apiUrl } from "../../lib/api";
import { useAudioEngine } from "../useAudioEngine";

type AudioListener = (event: Event) => void;

class MockAudio {
  static instances: MockAudio[] = [];

  src = "";
  preload = "";
  currentTime = 0;
  duration = 0;
  volume = 1;
  muted = false;
  paused = true;
  crossOrigin: string | null = null;
  error: { code: number } | null = null;

  private listeners = new Map<string, Set<AudioListener>>();

  play = vi.fn(async () => {
    this.paused = false;
    this.emit("play");
  });

  pause = vi.fn(() => {
    this.paused = true;
  });

  load = vi.fn();

  removeAttribute = vi.fn((name: string) => {
    if (name === "src") {
      this.src = "";
    }
  });

  addEventListener = vi.fn((type: string, listener: AudioListener) => {
    const listeners = this.listeners.get(type) ?? new Set<AudioListener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  });

  removeEventListener = vi.fn((type: string, listener: AudioListener) => {
    this.listeners.get(type)?.delete(listener);
  });

  constructor() {
    MockAudio.instances.push(this);
  }

  emit(type: string) {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener(new Event(type));
    }
  }
}

function makeTrack(id: string): Track {
  return {
    id,
    number: "01",
    title: `Track ${id}`,
    artist: "Artist",
    album: "Album",
    year: "2026",
    duration: 180,
    coverUrl: "https://example.com/cover.jpg",
    audioUrl: `blob:https://example.com/${id}`,
  };
}

function currentAudio(): MockAudio {
  const audio = MockAudio.instances[MockAudio.instances.length - 1];
  if (!audio) {
    throw new Error("No audio element was created");
  }
  return audio;
}

async function finishTrack(audio: MockAudio) {
  await act(async () => {
    audio.pause();
    audio.emit("pause");
    audio.emit("ended");
    await Promise.resolve();
  });
}

describe("useAudioEngine", () => {
  beforeEach(() => {
    MockAudio.instances = [];
    vi.stubGlobal("Audio", MockAudio);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("autoplays the next track after the current track ends", async () => {
    const queue = [makeTrack("t1"), makeTrack("t2")];
    const { result } = renderHook(() => useAudioEngine({ initialQueue: queue }));
    const audio = currentAudio();

    expect(audio.src).toBe(queue[0].audioUrl);

    act(() => {
      result.current.togglePlay();
    });
    expect(result.current.isPlaying).toBe(true);
    expect(audio.play).toHaveBeenCalledTimes(1);

    audio.currentTime = 180;
    await finishTrack(audio);

    expect(result.current.currentTrack?.id).toBe("t2");
    expect(result.current.isPlaying).toBe(true);
    expect(audio.src).toBe(queue[1].audioUrl);
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it("stops when the last track ends with repeat off", async () => {
    const queue = [makeTrack("t1")];
    const { result } = renderHook(() => useAudioEngine({ initialQueue: queue }));
    const audio = currentAudio();

    act(() => {
      result.current.togglePlay();
      result.current.seek(90);
    });

    await finishTrack(audio);

    expect(result.current.currentTrack?.id).toBe("t1");
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentTime).toBe(0);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  it("restarts the current track when repeat ONE is active", async () => {
    const queue = [makeTrack("t1")];
    const { result } = renderHook(() => useAudioEngine({ initialQueue: queue }));

    act(() => {
      result.current.cycleRepeat();
      result.current.cycleRepeat();
    });
    expect(result.current.repeatMode).toBe("ONE");

    const audio = currentAudio();
    act(() => {
      result.current.togglePlay();
    });
    audio.currentTime = 180;

    await finishTrack(audio);

    expect(result.current.currentTrack?.id).toBe("t1");
    expect(result.current.isPlaying).toBe(true);
    expect(audio.currentTime).toBe(0);
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it("restarts a single-track queue when repeat ALL wraps to the same track", async () => {
    const queue = [makeTrack("t1")];
    const { result } = renderHook(() => useAudioEngine({ initialQueue: queue }));

    act(() => {
      result.current.cycleRepeat();
    });
    expect(result.current.repeatMode).toBe("ALL");

    const audio = currentAudio();
    act(() => {
      result.current.togglePlay();
    });
    audio.currentTime = 180;

    await finishTrack(audio);

    expect(result.current.currentTrack?.id).toBe("t1");
    expect(result.current.isPlaying).toBe(true);
    expect(audio.currentTime).toBe(0);
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it("enables CORS for media served by the API", () => {
    const track = {
      ...makeTrack("api-1"),
      audioUrl: apiUrl("/discover/jamendo/audio/1"),
    };
    const { result } = renderHook(() => useAudioEngine({ initialQueue: [track] }));
    const audio = currentAudio();

    expect(audio.crossOrigin).toBe("anonymous");
    expect(audio.src).toBe(track.audioUrl);
    expect(result.current.currentTrack?.id).toBe("api-1");
  });

  it("ignores aborted media loads and reports real stream failures", async () => {
    const onError = vi.fn();
    const { result } = renderHook(() =>
      useAudioEngine({ initialQueue: [makeTrack("t1")], onError }),
    );
    const audio = currentAudio();

    act(() => {
      result.current.togglePlay();
    });
    audio.error = { code: 1 };
    act(() => {
      audio.emit("error");
    });
    expect(onError).not.toHaveBeenCalled();
    expect(result.current.isPlaying).toBe(true);

    audio.error = { code: 4 };
    act(() => {
      audio.emit("error");
    });
    expect(onError).toHaveBeenCalledWith("Audio stream failed to load.");
    expect(result.current.isPlaying).toBe(false);
  });

  it("keeps the same audio element when the repeat mode changes", () => {
    const queue = [makeTrack("t1"), makeTrack("t2")];
    const { result } = renderHook(() => useAudioEngine({ initialQueue: queue }));
    const audio = currentAudio();

    act(() => {
      result.current.cycleRepeat();
    });

    expect(MockAudio.instances).toHaveLength(1);
    expect(result.current.audioElement).toBe(audio);
    expect(audio.src).toBe(queue[0].audioUrl);
  });
});
