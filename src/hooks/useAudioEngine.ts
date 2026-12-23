import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { isApiMediaUrl } from "../lib/api";
import type { RepeatMode, Track } from "../types/music";
import { clamp } from "../utils/player";
import { useMediaSession } from "./useMediaSession";
import { usePlaybackQueue } from "./usePlaybackQueue";

export interface UseAudioEngineOptions {
  initialQueue: Track[];
  initialTrackId?: string;
  onError?: (message: string) => void;
}

export interface AudioEngineState {
  queue: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  nextSongs: Track[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  shuffleSeed: number | null;
  repeatMode: RepeatMode;
  audioElement: HTMLAudioElement | null;
  togglePlay: () => void;
  playTrack: (track: Track) => void;
  selectTrack: (track: Track, catalog?: Track[], autoplay?: boolean) => void;
  next: () => void;
  prev: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  playNext: (track: Track) => void;
  enqueue: (tracks: Track | Track[]) => void;
  removeAt: (index: number) => void;
  syncCatalog: (catalog: Track[], preferredTrackId?: string) => void;
}

export function useAudioEngine({
  initialQueue,
  initialTrackId,
  onError,
}: UseAudioEngineOptions): AudioEngineState {
  const {
    queue,
    currentIndex,
    currentTrack,
    upcomingTracks,
    shuffle,
    shuffleSeed,
    repeatMode,
    selectFromQueue,
    stepNext,
    stepPrev,
    toggleShuffle,
    cycleRepeat,
    playNext,
    enqueue,
    removeAt,
  } = usePlaybackQueue(initialQueue);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioListenersRef = useRef<Set<() => void>>(new Set());
  const isPlayingRef = useRef(false);
  const repeatModeRef = useRef<RepeatMode>(repeatMode);
  const onErrorRef = useRef(onError);
  const currentTrackRef = useRef<Track | null>(currentTrack);
  const stepNextRef = useRef(stepNext);
  const appliedInitialTrackRef = useRef(false);
  const pendingAutoplayRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(currentTrack?.duration ?? 0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);

  const notifyAudioListeners = useCallback(() => {
    audioListenersRef.current.forEach((listener) => listener());
  }, []);

  const audioElement = useSyncExternalStore(
    useCallback((listener: () => void) => {
      audioListenersRef.current.add(listener);
      return () => {
        audioListenersRef.current.delete(listener);
      };
    }, []),
    () => audioRef.current,
    () => null,
  );

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    stepNextRef.current = stepNext;
  }, [stepNext]);

  useEffect(() => {
    if (appliedInitialTrackRef.current || !initialTrackId) return;
    const target = initialQueue.find((t) => t.id === initialTrackId);
    if (!target) return;
    appliedInitialTrackRef.current = true;
    pendingAutoplayRef.current = false;
    selectFromQueue(target, initialQueue);
  }, [initialQueue, initialTrackId, selectFromQueue]);

  const safePlay = useCallback(async (audio: HTMLAudioElement) => {
    try {
      await audio.play();
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError") {
        onErrorRef.current?.("Playback blocked by browser autoplay policy.");
      } else if (name === "AbortError") {
        return;
      } else {
        onErrorRef.current?.("Unable to play this audio track.");
      }
    }
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
    notifyAudioListeners();

    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };

    const handlePlay = () => {
      setIsPlaying(true);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleEnded = () => {
      if (repeatModeRef.current === "ONE") {
        audio.currentTime = 0;
        void safePlay(audio);
        return;
      }

      const playingTrack = currentTrackRef.current;
      pendingAutoplayRef.current = true;
      const nextTrack = stepNextRef.current(true);
      if (!nextTrack) {
        pendingAutoplayRef.current = false;
        setIsPlaying(false);
        setCurrentTime(0);
        return;
      }
      if (playingTrack && nextTrack.id === playingTrack.id) {
        pendingAutoplayRef.current = false;
        audio.currentTime = 0;
        setCurrentTime(0);
        void safePlay(audio);
      }
    };

    const handleError = () => {
      if (!audio.src || audio.error?.code === 1) return;
      setIsPlaying(false);
      onErrorRef.current?.("Audio stream failed to load.");
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    return () => {
      audio.pause();
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      audio.src = "";
      audioRef.current = null;
      notifyAudioListeners();
    };
  }, [notifyAudioListeners, safePlay]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = clamp(volume, 0, 1);
    audio.muted = muted;
  }, [muted, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const trackUrl = currentTrack?.audioUrl;
    const trackDuration = currentTrack?.duration ?? 0;

    if (!trackUrl) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      pendingAutoplayRef.current = false;
      queueMicrotask(() => {
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(trackDuration);
      });
      return;
    }

    const shouldPlay = pendingAutoplayRef.current || isPlayingRef.current;
    pendingAutoplayRef.current = false;

    const nextCrossOrigin = isApiMediaUrl(trackUrl) ? "anonymous" : null;
    if (audio.crossOrigin !== nextCrossOrigin) {
      audio.crossOrigin = nextCrossOrigin;
    }

    if (audio.src !== trackUrl) {
      audio.src = trackUrl;
      audio.load();
    }

    queueMicrotask(() => {
      setCurrentTime(0);
      setDuration(trackDuration);
    });

    if (shouldPlay) {
      void safePlay(audio);
    }
  }, [currentTrack?.audioUrl, currentTrack?.duration, currentTrack?.id, safePlay]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const track = currentTrackRef.current;
    if (!audio) return;

    if (!track?.audioUrl) {
      onErrorRef.current?.("No audio source available for this track.");
      return;
    }

    if (!audio.paused) {
      audio.pause();
      return;
    }

    if (!audio.src) {
      audio.src = track.audioUrl;
      audio.load();
    }
    void safePlay(audio);
  }, [safePlay]);

  const playTrack = useCallback(
    (track: Track) => {
      pendingAutoplayRef.current = true;
      selectFromQueue(track);
      const audio = audioRef.current;
      if (audio && track.audioUrl && audio.src === track.audioUrl) {
        audio.currentTime = 0;
        void safePlay(audio);
      }
    },
    [safePlay, selectFromQueue],
  );

  const selectTrack = useCallback(
    (track: Track, catalog?: Track[], autoplay = true) => {
      pendingAutoplayRef.current = autoplay;
      selectFromQueue(track, catalog);
      const audio = audioRef.current;
      if (autoplay && audio && track.audioUrl && audio.src === track.audioUrl) {
        audio.currentTime = 0;
        void safePlay(audio);
      }
    },
    [safePlay, selectFromQueue],
  );

  const syncCatalog = useCallback(
    (catalog: Track[], preferredTrackId?: string) => {
      if (catalog.length === 0) return;
      const target =
        (preferredTrackId ? catalog.find((t) => t.id === preferredTrackId) : undefined) ??
        catalog[0];
      pendingAutoplayRef.current = false;
      selectFromQueue(target, catalog);
    },
    [selectFromQueue],
  );

  const next = useCallback(() => {
    const shouldAutoplay = isPlayingRef.current;
    pendingAutoplayRef.current = shouldAutoplay;
    const nextTrack = stepNext();
    if (!nextTrack) {
      pendingAutoplayRef.current = false;
      return;
    }
    const audio = audioRef.current;
    if (shouldAutoplay && audio && nextTrack.audioUrl && audio.src === nextTrack.audioUrl) {
      audio.currentTime = 0;
      void safePlay(audio);
    }
  }, [safePlay, stepNext]);

  const prev = useCallback(() => {
    const audio = audioRef.current;
    const currentPos = audio?.currentTime ?? 0;
    if (audio && currentPos > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const shouldAutoplay = isPlayingRef.current;
    pendingAutoplayRef.current = shouldAutoplay;
    const prevTrack = stepPrev(currentPos);
    if (!prevTrack) {
      pendingAutoplayRef.current = false;
      return;
    }
    if (shouldAutoplay && audio && prevTrack.audioUrl && audio.src === prevTrack.audioUrl) {
      audio.currentTime = 0;
      void safePlay(audio);
    }
  }, [safePlay, stepPrev]);

  const seek = useCallback(
    (time: number) => {
      const audio = audioRef.current;
      const maxDuration =
        audio && Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : duration || currentTrack?.duration || 0;
      const target = clamp(time, 0, Math.max(0, maxDuration));
      if (audio) {
        audio.currentTime = target;
      }
      setCurrentTime(target);
    },
    [currentTrack?.duration, duration],
  );

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = clamp(nextVolume, 0, 1);
    setVolumeState(clamped);
    if (clamped > 0) {
      setMuted(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prevMuted) => !prevMuted);
  }, []);

  const effectiveDuration = useMemo(
    () => (duration > 0 ? duration : (currentTrack?.duration ?? 0)),
    [currentTrack?.duration, duration],
  );

  useMediaSession({
    track: currentTrack,
    isPlaying,
    currentTime,
    duration: effectiveDuration,
    onPlay: () => {
      const audio = audioRef.current;
      const track = currentTrackRef.current;
      if (!audio || !track?.audioUrl) return;
      if (!audio.src) {
        audio.src = track.audioUrl;
        audio.load();
      }
      void safePlay(audio);
    },
    onPause: () => {
      audioRef.current?.pause();
    },
    onPrev: prev,
    onNext: next,
    onSeek: seek,
  });

  return {
    queue,
    currentIndex,
    currentTrack,
    nextSongs: upcomingTracks,
    isPlaying,
    currentTime,
    duration: effectiveDuration,
    volume,
    muted,
    shuffle,
    shuffleSeed,
    repeatMode,
    audioElement,
    togglePlay,
    playTrack,
    selectTrack,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    playNext,
    enqueue,
    removeAt,
    syncCatalog,
  };
}
