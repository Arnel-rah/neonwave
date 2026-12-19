import { useEffect, useRef } from "react";

import type { Track } from "../types/music";

interface UseMediaSessionOptions {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
}

function guessArtworkType(url: string): string | undefined {
  const lower = url.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return undefined;
}

export function useMediaSession({
  track,
  isPlaying,
  currentTime,
  duration,
  onPlay,
  onPause,
  onPrev,
  onNext,
  onSeek,
}: UseMediaSessionOptions) {
  const lastPositionSyncRef = useRef(0);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;

    if (!track) {
      ms.metadata = null;
      return;
    }

    const artwork: MediaImage[] = [];
    if (track.coverUrl) {
      const type = guessArtworkType(track.coverUrl);
      artwork.push(type ? { src: track.coverUrl, type } : { src: track.coverUrl });
    }

    try {
      ms.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork,
      });
    } catch {
      throw new Error("Not supported");
    }
  }, [track]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    } catch {
      throw new Error("Not supported");
    }
  }, [isPlaying]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;

    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler | null]> = [
      ["play", onPlay],
      ["pause", onPause],
      ["previoustrack", onPrev],
      ["nexttrack", onNext],
      [
        "seekbackward",
        (details) => {
          const offset = details.seekOffset ?? 10;
          onSeek(Math.max(0, currentTime - offset));
        },
      ],
      [
        "seekforward",
        (details) => {
          const offset = details.seekOffset ?? 10;
          const maxDuration =
            Number.isFinite(duration) && duration > 0 ? duration : currentTime + offset;
          onSeek(Math.min(maxDuration, currentTime + offset));
        },
      ],
      [
        "seekto",
        (details) => {
          if (typeof details.seekTime === "number" && Number.isFinite(details.seekTime)) {
            onSeek(Math.max(0, details.seekTime));
          }
        },
      ],
    ];

    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        throw new Error("Not supported");
      }
    }

    return () => {
      for (const [action] of handlers) {
        try {
          ms.setActionHandler(action, null);
        } catch {
          throw new Error("Not");
        }
      }
    };
  }, [currentTime, duration, onNext, onPause, onPlay, onPrev, onSeek]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== "function") return;
    if (!Number.isFinite(duration) || duration <= 0) return;

    const now = performance.now();
    const isStateTransition =
      Math.abs(currentTime - lastPositionSyncRef.current) >= 0.9 || !isPlaying;
    if (!isStateTransition && now - lastPositionSyncRef.current < 900) return;

    const clampedPosition = Math.min(Math.max(0, currentTime), duration);
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: isPlaying ? 1 : 0,
        position: clampedPosition,
      });
      lastPositionSyncRef.current = clampedPosition;
    } catch {
      throw new Error("Not");
    }
  }, [currentTime, duration, isPlaying]);
}
