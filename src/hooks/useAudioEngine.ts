import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { RepeatMode, Track } from "../types/music";
import { clamp } from "../utils/player";

export interface UseAudioEngineOptions {
  initialQueue?: Track[];
  initialTrackId?: string;
  onError?: (message: string) => void;
}

function nextRepeatMode(current: RepeatMode): RepeatMode {
  if (current === "OFF") return "ALL";
  if (current === "ALL") return "ONE";
  return "OFF";
}

export function useAudioEngine(options: UseAudioEngineOptions = {}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<Track[]>(options.initialQueue ?? []);
  const indexRef = useRef<number>(-1);
  const shuffleRef = useRef<boolean>(false);
  const repeatRef = useRef<RepeatMode>("OFF");
  const onErrorRef = useRef(options.onError);

  const initialIndex = useMemo(() => {
    const list = options.initialQueue ?? [];
    if (list.length === 0) return -1;
    if (!options.initialTrackId) return 0;
    const found = list.findIndex((t) => t.id === options.initialTrackId);
    return found >= 0 ? found : 0;
  }, [options.initialQueue, options.initialTrackId]);

  const [queue, setQueue] = useState<Track[]>(options.initialQueue ?? []);
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number | undefined>(undefined);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("OFF");

  useEffect(() => {
    onErrorRef.current = options.onError;
  }, [options.onError]);

  useEffect(() => {
    queueRef.current = queue;
    indexRef.current = currentIndex;
    shuffleRef.current = shuffle;
    repeatRef.current = repeatMode;
  }, [queue, currentIndex, shuffle, repeatMode]);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  const loadTrackAt = useCallback((list: Track[], idx: number, autoplay: boolean) => {
    const track = list[idx];
    if (!track) return;

    queueRef.current = list;
    indexRef.current = idx;
    setQueue(list);
    setCurrentIndex(idx);
    setCurrentTime(0);
    setDuration(track.duration > 0 ? track.duration : undefined);

    const audio = audioRef.current;
    if (!audio) {
      setIsPlaying(autoplay);
      return;
    }

    if (!track.audioUrl) {
      audio.pause();
      audio.removeAttribute("src");
      setIsPlaying(false);
      return;
    }

    if (audio.src !== track.audioUrl) {
      audio.src = track.audioUrl;
      audio.load();
    }
    audio.currentTime = 0;

    if (autoplay) {
      void audio.play().catch(() => {
        setIsPlaying(false);
        onErrorRef.current?.("Playback blocked or audio source unavailable.");
      });
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  const selectTrack = useCallback(
    (track: Track, nextQueue?: Track[]) => {
      const list = nextQueue && nextQueue.length > 0 ? nextQueue : queueRef.current;
      const existingIdx = list.findIndex((t) => t.id === track.id);

      if (existingIdx >= 0) {
        loadTrackAt(list, existingIdx, true);
        return;
      }

      const merged = [track, ...list];
      loadTrackAt(merged, 0, true);
    },
    [loadTrackAt],
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const idx = indexRef.current;
    const track = idx >= 0 ? queueRef.current[idx] : null;
    if (!track) return;

    if (!audio || !track.audioUrl) {
      setIsPlaying((prev) => !prev);
      return;
    }

    if (audio.paused) {
      void audio.play().catch(() => {
        setIsPlaying(false);
        onErrorRef.current?.("Playback blocked or audio source unavailable.");
      });
    } else {
      audio.pause();
    }
  }, []);

  const seek = useCallback(
    (time: number) => {
      const idx = indexRef.current;
      const track = idx >= 0 ? queueRef.current[idx] : null;
      const maxDuration = duration ?? track?.duration ?? 0;
      const target = clamp(time, 0, Math.max(0, maxDuration));

      setCurrentTime(target);
      const audio = audioRef.current;
      if (audio && track?.audioUrl && Number.isFinite(audio.duration)) {
        audio.currentTime = clamp(target, 0, audio.duration);
      }
    },
    [duration],
  );

  const next = useCallback(() => {
    const list = queueRef.current;
    const idx = indexRef.current;
    if (list.length === 0 || idx < 0) return;

    if (repeatRef.current === "ONE") {
      loadTrackAt(list, idx, true);
      return;
    }

    if (shuffleRef.current && list.length > 1) {
      let candidate = Math.floor(Math.random() * list.length);
      if (candidate === idx) candidate = (idx + 1) % list.length;
      loadTrackAt(list, candidate, true);
      return;
    }

    if (idx + 1 < list.length) {
      loadTrackAt(list, idx + 1, true);
      return;
    }

    if (repeatRef.current === "ALL") {
      loadTrackAt(list, 0, true);
      return;
    }

    audioRef.current?.pause();
    setIsPlaying(false);
  }, [loadTrackAt]);

  const prev = useCallback(() => {
    const list = queueRef.current;
    const idx = indexRef.current;
    if (list.length === 0 || idx < 0) return;

    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const prevIdx = idx > 0 ? idx - 1 : repeatRef.current === "ALL" ? list.length - 1 : 0;
    loadTrackAt(list, prevIdx, true);
  }, [loadTrackAt]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prevShuffle) => {
      const nextShuffle = !prevShuffle;
      shuffleRef.current = nextShuffle;
      return nextShuffle;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prevMode) => {
      const nextMode = nextRepeatMode(prevMode);
      repeatRef.current = nextMode;
      return nextMode;
    });
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handleEnded = () => next();
    const handleError = () => {
      setIsPlaying(false);
      onErrorRef.current?.("Unable to load audio stream.");
    };

    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    return () => {
      audio.pause();
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      audioRef.current = null;
    };
  }, [next]);

  const nextSongs = useMemo(() => {
    if (queue.length === 0 || currentIndex < 0) return [];
    const ordered = [...queue.slice(currentIndex + 1), ...queue.slice(0, currentIndex)];
    return ordered.slice(0, 5);
  }, [queue, currentIndex]);

  return {
    queue,
    currentTrack,
    nextSongs,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeatMode,
    selectTrack,
    togglePlay,
    seek,
    prev,
    next,
    toggleShuffle,
    cycleRepeat,
  };
}
