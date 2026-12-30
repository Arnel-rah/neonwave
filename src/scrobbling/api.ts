import { api } from "../lib/api";
import type { Track, TrackSource } from "../types/music";

export interface TrackPayload {
  number: string;
  title: string;
  artist: string;
  subtitle: string | null;
  album: string;
  year: number | null;
  duration_s: number;
  cover_url: string | null;
  source?: TrackSource;
  external_id?: string | null;
}

export interface ScrobblePayload {
  track: TrackPayload;
  played_at: string;
  listened_s: number;
}

export function toTrackPayload(track: Track): TrackPayload {
  const parsedYear = Number.parseInt(track.year, 10);
  const year =
    Number.isFinite(parsedYear) && parsedYear >= 1000 && parsedYear <= 9999 ? parsedYear : null;
  const duration = Number.isFinite(track.duration) ? Math.round(track.duration) : 0;
  const source = track.source === "youtube" ? "youtube" : "catalog";

  return {
    number: (track.number ?? "").trim().slice(0, 16),
    title: track.title,
    artist: track.artist,
    subtitle: track.subtitle?.trim() || null,
    album: track.album,
    year,
    duration_s: Math.min(36000, Math.max(1, duration)),
    cover_url: track.coverUrl?.startsWith("https://") ? track.coverUrl : null,
    source,
    external_id: source === "youtube" ? (track.externalId ?? null) : null,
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
