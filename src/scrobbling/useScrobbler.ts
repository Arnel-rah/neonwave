import { useEffect, useRef } from "react";

import { useAuth } from "../auth/AuthContext";
import type { Track } from "../types/music";
import { clearNowPlaying, putNowPlaying, toTrackPayload } from "./api";
import { flushQueue, submitScrobble } from "./queue";
import { MAX_JUMP_S, listenedDelta, scrobbleThreshold } from "./rules";

interface ListenSession {
  startedAt: string;
  listened: number;
  lastTime: number | null;
  sent: boolean;
}

const EMPTY_SESSION: ListenSession = { startedAt: "", listened: 0, lastTime: null, sent: false };

function freshSession(lastTime: number | null): ListenSession {
  return { startedAt: new Date().toISOString(), listened: 0, lastTime, sent: false };
}

export function useScrobbler(track: Track | null, currentTime: number, isPlaying: boolean): void {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const trackId = track?.id ?? null;
  const trackAudioUrl = track?.audioUrl ?? "";
  const trackDuration = track?.duration ?? 0;

  const session = useRef<ListenSession>({ ...EMPTY_SESSION });
  const announced = useRef(false);

  useEffect(() => {
    session.current = freshSession(null);
    announced.current = false;
  }, [trackId, trackAudioUrl, trackDuration]);

  useEffect(() => {
    if (userId === null) return;

    if (track && isPlaying) {
      if (!session.current.startedAt) {
        session.current.startedAt = new Date().toISOString();
      }
      announced.current = true;
      void putNowPlaying(track, session.current.startedAt).catch(() => undefined);
    } else if (announced.current) {
      announced.current = false;
      void clearNowPlaying().catch(() => undefined);
    }
  }, [userId, track, isPlaying]);

  useEffect(() => {
    const current = session.current;
    const previous = current.lastTime;
    current.lastTime = currentTime;

    if (userId === null || !track || !isPlaying) return;

    const jumpedBackToStart =
      previous !== null && previous - currentTime > MAX_JUMP_S && currentTime <= MAX_JUMP_S;

    if (jumpedBackToStart) {
      session.current = freshSession(currentTime);
      void putNowPlaying(track, session.current.startedAt).catch(() => undefined);
      return;
    }

    if (current.sent) return;

    current.listened += listenedDelta(previous, currentTime);
    if (current.listened < scrobbleThreshold(track.duration)) return;

    current.sent = true;
    void submitScrobble(userId, {
      track: toTrackPayload(track),
      played_at: current.startedAt || new Date().toISOString(),
      listened_s: Math.floor(current.listened),
    });
  }, [currentTime, track, isPlaying, userId]);

  useEffect(() => {
    if (userId === null) return;
    void flushQueue(userId);
    const onOnline = () => void flushQueue(userId);
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [userId]);
}
