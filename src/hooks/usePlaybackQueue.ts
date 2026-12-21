import { useCallback, useMemo, useState } from "react";

import type { RepeatMode, Track } from "../types/music";

export interface QueueState {
  baseQueue: Track[];
  queue: Track[];
  currentIndex: number;
  shuffleSeed: number | null;
  repeatMode: RepeatMode;
}

function createSeed(): number {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] || 1;
  }
  return Math.floor(Math.random() * 0xffffffff) || 1;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed(items: Track[], seed: number, anchorId?: string): Track[] {
  const rng = mulberry32(seed);
  const pool = anchorId ? items.filter((t) => t.id !== anchorId) : [...items];

  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  if (!anchorId) return pool;
  const anchor = items.find((t) => t.id === anchorId);
  return anchor ? [anchor, ...pool] : pool;
}

export function usePlaybackQueue(initialTracks: Track[] = []) {
  const [state, setState] = useState<QueueState>(() => ({
    baseQueue: initialTracks,
    queue: initialTracks,
    currentIndex: initialTracks.length > 0 ? 0 : -1,
    shuffleSeed: null,
    repeatMode: "OFF",
  }));

  const currentTrack = useMemo(
    () => (state.currentIndex >= 0 ? (state.queue[state.currentIndex] ?? null) : null),
    [state.queue, state.currentIndex],
  );

  const upcomingTracks = useMemo(() => {
    if (state.currentIndex < 0) return [];
    return state.queue.slice(state.currentIndex + 1);
  }, [state.queue, state.currentIndex]);

  const setCatalog = useCallback((tracks: Track[], keepCurrentId?: string) => {
    setState((prev) => {
      if (tracks.length === 0) {
        return {
          ...prev,
          baseQueue: [],
          queue: [],
          currentIndex: -1,
        };
      }

      const anchorId = keepCurrentId ?? prev.queue[prev.currentIndex]?.id;
      const nextQueue =
        prev.shuffleSeed !== null ? shuffleWithSeed(tracks, prev.shuffleSeed, anchorId) : tracks;

      const foundIdx = anchorId ? nextQueue.findIndex((t) => t.id === anchorId) : 0;
      return {
        ...prev,
        baseQueue: tracks,
        queue: nextQueue,
        currentIndex: foundIdx >= 0 ? foundIdx : 0,
      };
    });
  }, []);

  const selectFromQueue = useCallback((track: Track, catalog?: Track[]) => {
    setState((prev) => {
      const base = catalog && catalog.length > 0 ? catalog : prev.baseQueue;
      const workingQueue =
        prev.shuffleSeed !== null && catalog && catalog.length > 0
          ? shuffleWithSeed(base, prev.shuffleSeed, track.id)
          : prev.queue.length > 0 && !catalog
            ? prev.queue
            : base;

      const existingIdx = workingQueue.findIndex((t) => t.id === track.id);
      if (existingIdx >= 0) {
        return {
          ...prev,
          baseQueue: base,
          queue: workingQueue,
          currentIndex: existingIdx,
        };
      }

      const nextQueue = [...workingQueue, track];
      return {
        ...prev,
        baseQueue: base,
        queue: nextQueue,
        currentIndex: nextQueue.length - 1,
      };
    });
  }, []);

  const playNext = useCallback((track: Track) => {
    setState((prev) => {
      if (prev.currentIndex < 0 || prev.queue.length === 0) {
        return {
          ...prev,
          queue: [track],
          currentIndex: 0,
        };
      }

      const withoutDup = prev.queue.filter(
        (t, idx) => idx === prev.currentIndex || t.id !== track.id,
      );
      const currentIdx = withoutDup.findIndex((t) => t.id === prev.queue[prev.currentIndex]?.id);
      const insertAt = Math.max(0, currentIdx + 1);

      const nextQueue = [...withoutDup.slice(0, insertAt), track, ...withoutDup.slice(insertAt)];

      return {
        ...prev,
        queue: nextQueue,
        currentIndex: currentIdx >= 0 ? currentIdx : prev.currentIndex,
      };
    });
  }, []);

  const enqueue = useCallback((tracks: Track | Track[]) => {
    const incoming = Array.isArray(tracks) ? tracks : [tracks];
    if (incoming.length === 0) return;

    setState((prev) => {
      const existingIds = new Set(prev.queue.map((t) => t.id));
      const uniqueIncoming = incoming.filter((t) => !existingIds.has(t.id));
      if (uniqueIncoming.length === 0) return prev;

      const nextQueue = [...prev.queue, ...uniqueIncoming];
      return {
        ...prev,
        queue: nextQueue,
        currentIndex: prev.currentIndex < 0 ? 0 : prev.currentIndex,
      };
    });
  }, []);

  const removeAt = useCallback((index: number) => {
    setState((prev) => {
      if (index < 0 || index >= prev.queue.length) return prev;
      const nextQueue = prev.queue.filter((_, i) => i !== index);
      if (nextQueue.length === 0) {
        return { ...prev, queue: [], currentIndex: -1 };
      }
      let nextIndex = prev.currentIndex;
      if (index < prev.currentIndex) {
        nextIndex -= 1;
      } else if (index === prev.currentIndex) {
        nextIndex = Math.min(prev.currentIndex, nextQueue.length - 1);
      }
      return { ...prev, queue: nextQueue, currentIndex: nextIndex };
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setState((prev) => {
      if (prev.queue.length === 0) return prev;
      const currentTrack = prev.queue[prev.currentIndex];
      if (!currentTrack) return prev;

      if (prev.shuffleSeed !== null) {
        const baseIds = new Set(prev.baseQueue.map((t) => t.id));
        const extras = prev.queue.filter((t) => !baseIds.has(t.id));
        const restored = [...prev.baseQueue, ...extras];
        const currentIndex = restored.findIndex((t) => t.id === currentTrack.id);
        return {
          ...prev,
          shuffleSeed: null,
          queue: restored,
          currentIndex: currentIndex >= 0 ? currentIndex : 0,
        };
      }

      const seed = createSeed();
      const shuffled = shuffleWithSeed(prev.queue, seed, currentTrack.id);
      const currentIndex = shuffled.findIndex((t) => t.id === currentTrack.id);
      return {
        ...prev,
        shuffleSeed: seed,
        queue: shuffled,
        currentIndex: currentIndex >= 0 ? currentIndex : 0,
      };
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setState((prev) => {
      const nextMode: RepeatMode =
        prev.repeatMode === "OFF" ? "ALL" : prev.repeatMode === "ALL" ? "ONE" : "OFF";
      return { ...prev, repeatMode: nextMode };
    });
  }, []);

  const getNextTrack = useCallback(
    (fromEnded = false): { track: Track | null; nextIndex: number } => {
      if (state.queue.length === 0 || state.currentIndex < 0) {
        return { track: null, nextIndex: -1 };
      }
      if (fromEnded && state.repeatMode === "ONE") {
        return { track: state.queue[state.currentIndex], nextIndex: state.currentIndex };
      }
      if (state.currentIndex + 1 < state.queue.length) {
        const nextIndex = state.currentIndex + 1;
        return { track: state.queue[nextIndex], nextIndex };
      }
      if (state.repeatMode === "ALL") {
        return { track: state.queue[0], nextIndex: 0 };
      }
      return { track: null, nextIndex: state.currentIndex };
    },
    [state.currentIndex, state.queue, state.repeatMode],
  );

  const stepNext = useCallback(
    (fromEnded = false): Track | null => {
      const { track, nextIndex } = getNextTrack(fromEnded);
      if (!track) return null;
      setState((prev) => ({ ...prev, currentIndex: nextIndex }));
      return track;
    },
    [getNextTrack],
  );

  const stepPrev = useCallback(
    (currentTimeSeconds: number): Track | null => {
      if (state.queue.length === 0 || state.currentIndex < 0) return null;
      if (currentTimeSeconds > 3) {
        return state.queue[state.currentIndex];
      }
      const prevIndex =
        state.currentIndex > 0
          ? state.currentIndex - 1
          : state.repeatMode === "ALL"
            ? state.queue.length - 1
            : 0;
      setState((prev) => ({ ...prev, currentIndex: prevIndex }));
      return state.queue[prevIndex];
    },
    [state.currentIndex, state.queue, state.repeatMode],
  );

  return {
    queue: state.queue,
    currentIndex: state.currentIndex,
    currentTrack,
    upcomingTracks,
    shuffle: state.shuffleSeed !== null,
    shuffleSeed: state.shuffleSeed,
    repeatMode: state.repeatMode,
    setCatalog,
    selectFromQueue,
    playNext,
    enqueue,
    removeAt,
    toggleShuffle,
    cycleRepeat,
    stepNext,
    stepPrev,
  };
}
