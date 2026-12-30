import { useEffect, useMemo, useState } from "react";

import { apiUrl } from "../lib/api";
import { useApi } from "../profile/useApi";
import type { Track } from "../types/music";
import { fallbackCoverDataUrl } from "../utils/localLibrary";

export interface YoutubeTrackResult {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration_s?: number;
  cover_url?: string | null;
}

export interface YoutubeSearchResponse {
  results?: YoutubeTrackResult[];
}

export interface YoutubeStatusResponse {
  enabled?: boolean;
}

export interface YoutubeSearchOptions {
  limit?: number;
  enabled?: boolean;
  refreshToken?: number;
  debounceMs?: number;
}

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;
const DEFAULT_DEBOUNCE_MS = 450;
const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function clampLimit(limit: number): number {
  return Math.min(Math.max(Math.floor(limit), 1), MAX_LIMIT);
}

export function isYoutubeVideoId(value: unknown): value is string {
  return typeof value === "string" && YOUTUBE_ID_PATTERN.test(value);
}

export function youtubeAudioPath(videoId: string): string {
  return apiUrl(`/discover/youtube/audio/${videoId}`);
}

export function youtubeSearchPath(query: string, limit = DEFAULT_LIMIT): string {
  const searchParams = new URLSearchParams();
  searchParams.set("q", query.trim());
  searchParams.set("limit", String(clampLimit(limit)));
  return `/discover/youtube/search?${searchParams.toString()}`;
}

export function mapYoutubeTrack(track: YoutubeTrackResult): Track {
  const artist = track.artist?.trim() || "YouTube";
  const album = track.album ?? "";
  const duration = Number.isFinite(track.duration_s) ? Math.max(0, Number(track.duration_s)) : 0;

  return {
    id: `youtube-${track.id}`,
    number: "",
    title: track.title,
    artist,
    subtitle: undefined,
    album,
    year: "",
    duration,
    coverUrl: track.cover_url || fallbackCoverDataUrl(`${artist} ${album || track.title}`),
    audioUrl: youtubeAudioPath(track.id),
    source: "youtube",
    externalId: track.id,
  };
}

export function mapYoutubeTracks(response: unknown): Track[] {
  const results =
    response && typeof response === "object" && "results" in response
      ? (response as { results?: unknown }).results
      : undefined;

  if (!Array.isArray(results)) return [];
  return results
    .filter(
      (track): track is YoutubeTrackResult =>
        Boolean(track) &&
        typeof track === "object" &&
        isYoutubeVideoId((track as YoutubeTrackResult).id),
    )
    .map(mapYoutubeTrack);
}

export function useYoutubeStatus(refreshToken = 0) {
  const { data, error, loading } = useApi<YoutubeStatusResponse>(
    "/discover/youtube/status",
    refreshToken,
  );
  return {
    enabled: data?.enabled === true,
    loading,
    error,
  };
}

export function useYoutubeSearch(query: string, options: YoutubeSearchOptions = {}) {
  const {
    limit = DEFAULT_LIMIT,
    enabled = true,
    refreshToken = 0,
    debounceMs = DEFAULT_DEBOUNCE_MS,
  } = options;
  const trimmedQuery = query.trim();
  const [debouncedQuery, setDebouncedQuery] = useState(trimmedQuery);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(trimmedQuery), debounceMs);
    return () => window.clearTimeout(timer);
  }, [trimmedQuery, debounceMs]);

  const settled = trimmedQuery !== "" && debouncedQuery === trimmedQuery;
  const path = enabled && settled ? youtubeSearchPath(debouncedQuery, limit) : null;
  const { data, error, loading } = useApi<YoutubeSearchResponse>(path, refreshToken);
  const tracks = useMemo(() => mapYoutubeTracks(data), [data]);

  return {
    tracks,
    error,
    loading: trimmedQuery !== "" && enabled && (!settled || loading),
  };
}
