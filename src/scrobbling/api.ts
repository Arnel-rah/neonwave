import { api } from "../lib/api";
import type { Track } from "../types/music";

export interface TrackPayload {
  title: string;
  artist: string;
  album: string;
  duration_s: number;
  cover_url: string | null;
}

export interface ScrobblePayload {
  track: TrackPayload;
  played_at: string;
  listened_s: number;
}

export function toTrackPayload(track: Track): TrackPayload {
  return {
    title: track.title,
    artist: track.artist,
    album: track.album,
    duration_s: Math.round(track.duration),
    cover_url: track.coverUrl?.startsWith("https://") ? track.coverUrl : null,
  };
}

export function postScrobble(payload: ScrobblePayload): Promise<{ id: number }> {
  return api<{ id: number }>("/scrobbles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function putNowPlaying(track: Track, startedAt: string): Promise<void> {
  return api<void>("/now-playing", {
    method: "PUT",
    body: JSON.stringify({ track: toTrackPayload(track), started_at: startedAt }),
  });
}

export function clearNowPlaying(): Promise<void> {
  return api<void>("/now-playing", { method: "DELETE" });
}
