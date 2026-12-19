import { useCallback, useEffect, useRef, useState } from "react";

import type { RepeatMode, Track } from "../types/music";
import { usePlaybackQueue } from "./usePlaybackQueue";

interface UseAudioEngineOptions {
  initialQueue: Track[];
  initialTrackId?: string;
  onError?: (message: string) => void;
}

function getAudioErrorMessage(err: unknown, audio: HTMLAudioElement): string {
  const mediaError = audio.error;
  if (mediaError) {
    if (mediaError.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
      return "Format audio non supporté ou source indisponible.";
    }
    if (mediaError.code === MediaError.MEDIA_ERR_NETWORK) {
      return "Erreur réseau ou de lecture du flux audio.";
    }
    if (mediaError.code === MediaError.MEDIA_ERR_DECODE) {
      return "Impossible de décoder ce fichier audio local.";
    }
  }

  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError") {
      return "Playback blocked or audio source unavailable. Cliquez sur Play pour lancer la lecture.";
    }
    if (err.name === "NotSupportedError") {
      return "Format audio non supporté par ce navigateur.";
    }
  }

  return "Playback blocked or audio source unavailable.";
}

export function useAudioEngine({ initialQueue, initialTrackId, onError }: UseAudioEngineOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const queueApi = usePlaybackQueue(initialQueue);
  const {
    queue,
    currentIndex,
    currentTrack: queueCurrentTrack,
    upcomingTracks,
    shuffle,
    repeatMode,
    setCatalog,
    selectFromQueue,
    playNext,
    enqueue,
    removeAt,
    toggleShuffle,
    cycleRepeat,
    stepNext,
    stepPrev,
  } = queueApi;

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const currentTrack =
    queueCurrentTrack ??
    initialQueue.find((t) => t.id === initialTrackId) ??
    initialQueue[0] ??
    null;

  // Initialise l'élément <audio> une seule fois
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };

    const handleLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    const handleError = () => {
      setIsPlaying(false);
      onErrorRef.current?.(getAudioErrorMessage(null, audio));
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("error", handleError);

    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("error", handleError);
      audioRef.current = null;
    };
  }, []);

  const loadAndPlayTrack = useCallback(async (track: Track, shouldPlay: boolean) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!track.audioUrl) {
      setIsPlaying(false);
      onErrorRef.current?.("Source audio indisponible : importez un dossier local.");
      return;
    }

    if (audio.src !== track.audioUrl) {
      audio.src = track.audioUrl;
      audio.load();
      setCurrentTime(0);
      setDuration(Number.isFinite(track.duration) ? track.duration : 0);
    }

    if (!shouldPlay) return;

    try {
      await audio.play();
    } catch (err) {
      setIsPlaying(false);
      onErrorRef.current?.(getAudioErrorMessage(err, audio));
    }
  }, []);

  // Gestion fin de piste avec RepeatMode.ONE / ALL / OFF
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (repeatMode === "ONE") {
        audio.currentTime = 0;
        void audio.play().catch((err) => {
          setIsPlaying(false);
          onErrorRef.current?.(getAudioErrorMessage(err, audio));
        });
        return;
      }

      const nextTrack = stepNext(true);
      if (nextTrack) {
        void loadAndPlayTrack(nextTrack, true);
      } else {
        setIsPlaying(false);
        setCurrentTime(0);
      }
    };

    audio.addEventListener("ended", handleEnded);
    return () => audio.removeEventListener("ended", handleEnded);
  }, [loadAndPlayTrack, repeatMode, stepNext]);

  const selectTrack = useCallback(
    (track: Track, catalog?: Track[], shouldPlay = true) => {
      selectFromQueue(track, catalog);
      void loadAndPlayTrack(track, shouldPlay);
    },
    [loadAndPlayTrack, selectFromQueue],
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (!audio.paused) {
      audio.pause();
      return;
    }

    void loadAndPlayTrack(currentTrack, true);
  }, [currentTrack, loadAndPlayTrack]);

  const next = useCallback(() => {
    const nextTrack = stepNext(false);
    if (nextTrack) {
      void loadAndPlayTrack(nextTrack, true);
    }
  }, [loadAndPlayTrack, stepNext]);

  const prev = useCallback(() => {
    const audio = audioRef.current;
    const currentPos = audio?.currentTime ?? 0;

    if (currentPos > 3 && audio) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const prevTrack = stepPrev(currentPos);
    if (prevTrack) {
      void loadAndPlayTrack(prevTrack, true);
    }
  }, [loadAndPlayTrack, stepPrev]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const syncCatalog = useCallback(
    (tracks: Track[], keepCurrentId?: string) => {
      setCatalog(tracks, keepCurrentId);
    },
    [setCatalog],
  );

  return {
    queue,
    currentIndex,
    currentTrack,
    nextSongs: upcomingTracks,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeatMode: repeatMode as RepeatMode,
    selectTrack,
    togglePlay,
    next,
    prev,
    seek,
    toggleShuffle,
    cycleRepeat,
    playNext,
    enqueue,
    removeAt,
    syncCatalog,
  };
}
