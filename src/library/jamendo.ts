import type { Track } from "../types/music";
import { apiUrl } from "../lib/api";
import { fallbackCoverDataUrl } from "../utils/localLibrary";
import { useApi } from "../profile/useApi";

export interface JamendoTrack {
  id: string | number;
  name: string;
  artist_name: string;
  album_name?: string;
  duration?: number;
  image?: string;
  audio?: string;
  audiodownload?: string;
  license?: string;
  share_url?: string;
  release_date?: string;
}

export interface JamendoCatalogResponse {
  results?: JamendoTrack[];
  [key: string]: unknown;
}

export interface JamendoTracksParams {
  q?: string;
  tags?: string;
  limit?: number;
  offset?: number;
  audioformat?: "mp31" | "mp32" | "ogg" | "flac";
}

export interface JamendoTrendsParams {
  period?: "week" | "month" | "year" | "all";
  limit?: number;
}

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const DEFAULT_AUDIOFORMAT: JamendoTracksParams["audioformat"] = "mp32";

function clampLimit(limit: number): number {
  return Math.min(Math.max(Math.floor(limit), 1), MAX_LIMIT);
}

function periodOrder(period: string): string {
  switch (period) {
    case "week":
      return "listens_week";
    case "month":
      return "listens_month";
    case "year":
    case "all":
      return "listens_total";
    default:
      return "listens_week";
  }
}

export function jamendoTracksPath(params: JamendoTracksParams = {}): string {
  const searchParams = new URLSearchParams();
  searchParams.set("format", "json");
  searchParams.set("limit", String(clampLimit(params.limit ?? DEFAULT_LIMIT)));
  searchParams.set("audioformat", String(params.audioformat ?? DEFAULT_AUDIOFORMAT));

  if (params.q) {
    const q = params.q.trim();
    if (q) searchParams.set("search", q);
  }
  if (params.tags) {
    const tags = params.tags.trim();
    if (tags) searchParams.set("tags", tags);
  }
  if (params.offset != null) searchParams.set("offset", String(params.offset));

  return `/discover/jamendo/tracks?${searchParams.toString()}`;
}

export function jamendoTrendsPath(params: JamendoTrendsParams = {}): string {
  const searchParams = new URLSearchParams();
  searchParams.set("format", "json");
  searchParams.set("limit", String(clampLimit(params.limit ?? DEFAULT_LIMIT)));
  searchParams.set("order", periodOrder(params.period ?? "week"));
  searchParams.set("audioformat", String(DEFAULT_AUDIOFORMAT));

  return `/discover/jamendo/trends?${searchParams.toString()}`;
}

export function jamendoAudioPath(trackId: string | number): string {
  return apiUrl(`/discover/jamendo/audio/${trackId}`);
}

export function mapJamendoTrack(track: JamendoTrack): Track {
  const title = track.name;
  const artist = track.artist_name;
  const album = track.album_name ?? "";
  const year = track.release_date ? String(new Date(track.release_date).getFullYear()) : "";

  return {
    id: `jamendo-${track.id}`,
    number: "",
    title,
    artist,
    subtitle: undefined,
    album,
    year,
    duration: track.duration ?? 0,
    coverUrl: track.image ?? fallbackCoverDataUrl(`${artist} ${album || title}`),
    audioUrl: jamendoAudioPath(track.id),
  };
}

export function mapJamendoTracks(response: unknown): Track[] {
  const results =
    response && typeof response === "object" && "results" in response
      ? (response as { results?: unknown }).results
      : undefined;

  if (!Array.isArray(results)) return [];
  return results.map((track) => mapJamendoTrack(track as JamendoTrack));
}

export function useJamendoTracks(params: JamendoTracksParams = {}) {
  return useApi<JamendoCatalogResponse>(jamendoTracksPath(params));
}

export function useJamendoTrends(params: JamendoTrendsParams = {}) {
  return useApi<JamendoCatalogResponse>(jamendoTrendsPath(params));
}
