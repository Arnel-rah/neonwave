import { useCallback, useEffect, useMemo, useState } from "react";

import { api } from "../lib/api";
import { toTrackPayload } from "../scrobbling/api";
import type { FavoriteItem } from "../types/library";
import type { Track } from "../types/music";
import { looseTrackKey, trackKey } from "./trackMapping";

function itemFromTrack(trackId: number, track: Track): FavoriteItem {
  const parsedYear = Number.parseInt(track.year, 10);
  const duration = Number.isFinite(track.duration) ? Math.round(track.duration) : 0;
  const source = track.source === "youtube" ? "youtube" : "catalog";

  return {
    track_id: trackId,
    number: (track.number ?? "").trim(),
    title: track.title,
    artist: track.artist,
    subtitle: track.subtitle?.trim() || null,
    album: track.album,
    year: Number.isFinite(parsedYear) ? parsedYear : null,
    duration_s: Math.max(1, duration),
    cover_url: track.coverUrl?.startsWith("https://") ? track.coverUrl : null,
    source,
    external_id: source === "youtube" ? (track.externalId ?? null) : null,
    favorited_at: new Date().toISOString(),
  };
}

function pendingKeyForTrack(track: Track): string {
  if (track.source === "youtube" && track.externalId) {
    return `key:youtube:${track.externalId}`;
  }
  return `key:${trackKey(track)}`;
}

interface FavoritesData {
  owner: number | null;
  items: FavoriteItem[];
  error: string | null;
}

export interface FavoritesState {
  items: FavoriteItem[];
  loading: boolean;
  error: string | null;
  favoriteFor: (track: Track) => FavoriteItem | undefined;
  isFavorite: (track: Track) => boolean;
  isPending: (track: Track) => boolean;
  toggle: (track: Track) => Promise<boolean>;
  remove: (item: FavoriteItem) => Promise<boolean>;
  refresh: () => void;
}

export function useFavorites(userId: number | null): FavoritesState {
  const [data, setData] = useState<FavoritesData>({
    owner: null,
    items: [],
    error: null,
  });
  const [version, setVersion] = useState(0);
  const [pendingKeys, setPendingKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;

    api<{ items: FavoriteItem[] }>("/favorites")
      .then((response) => {
        if (cancelled) return;
        setData({ owner: userId, items: response.items, error: null });
      })
      .catch(() => {
        if (cancelled) return;
        setData((previous) => ({
          owner: userId,
          items: previous.owner === userId ? previous.items : [],
          error: "Could not load favorites.",
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [userId, version]);

  const refresh = useCallback(() => {
    setVersion((current) => current + 1);
  }, []);

  const isCurrentUser = userId !== null && data.owner === userId;
  const items = useMemo(() => (isCurrentUser ? data.items : []), [isCurrentUser, data.items]);
  const loading = userId !== null && !isCurrentUser;
  const error = isCurrentUser ? data.error : null;

  const applyItems = useCallback(
    (updater: (items: FavoriteItem[]) => FavoriteItem[]) => {
      if (userId === null) return;
      setData((previous) => ({
        owner: userId,
        items: updater(previous.owner === userId ? previous.items : []),
        error: null,
      }));
    },
    [userId],
  );

  const setFailure = useCallback(
    (message: string) => {
      if (userId === null) return;
      setData((previous) => ({
        owner: userId,
        items: previous.owner === userId ? previous.items : [],
        error: message,
      }));
    },
    [userId],
  );

  const favoriteFor = useCallback(
    (track: Track): FavoriteItem | undefined => {
      if (track.source === "youtube") {
        if (!track.externalId) return undefined;
        return items.find(
          (item) => item.source === "youtube" && item.external_id === track.externalId,
        );
      }

      const catalogItems = items.filter((item) => item.source !== "youtube");
      const exact = trackKey(track);
      const exactMatch = catalogItems.find((item) => trackKey(item) === exact);
      if (exactMatch) return exactMatch;
      const loose = looseTrackKey(track);
      return catalogItems.find((item) => looseTrackKey(item) === loose);
    },
    [items],
  );

  const isFavorite = useCallback((track: Track) => favoriteFor(track) !== undefined, [favoriteFor]);

  const isPending = useCallback(
    (track: Track): boolean => {
      const existing = favoriteFor(track);
      return pendingKeys.has(existing ? `id:${existing.track_id}` : pendingKeyForTrack(track));
    },
    [favoriteFor, pendingKeys],
  );

  const toggle = useCallback(
    async (track: Track): Promise<boolean> => {
      if (userId === null) return false;
      const existing = favoriteFor(track);
      const pendingKey = existing ? `id:${existing.track_id}` : pendingKeyForTrack(track);
      setPendingKeys((previous) => new Set(previous).add(pendingKey));

      try {
        if (existing) {
          await api<void>(`/favorites/${existing.track_id}`, { method: "DELETE" });
          applyItems((previous) => previous.filter((item) => item.track_id !== existing.track_id));
        } else {
          const result = await api<{ track_id: number }>("/favorites", {
            method: "PUT",
            body: JSON.stringify({ track: toTrackPayload(track) }),
          });
          applyItems((previous) => [
            itemFromTrack(result.track_id, track),
            ...previous.filter((item) => item.track_id !== result.track_id),
          ]);
        }
        return true;
      } catch {
        setFailure("Could not update favorites. Please try again.");
        return false;
      } finally {
        setPendingKeys((previous) => {
          const next = new Set(previous);
          next.delete(pendingKey);
          return next;
        });
      }
    },
    [userId, favoriteFor, applyItems, setFailure],
  );

  const remove = useCallback(
    async (item: FavoriteItem): Promise<boolean> => {
      if (userId === null) return false;
      const pendingKey = `id:${item.track_id}`;
      setPendingKeys((previous) => new Set(previous).add(pendingKey));

      try {
        await api<void>(`/favorites/${item.track_id}`, { method: "DELETE" });
        applyItems((previous) => previous.filter((entry) => entry.track_id !== item.track_id));
        return true;
      } catch {
        setFailure("Could not update favorites. Please try again.");
        return false;
      } finally {
        setPendingKeys((previous) => {
          const next = new Set(previous);
          next.delete(pendingKey);
          return next;
        });
      }
    },
    [userId, applyItems, setFailure],
  );

  return {
    items,
    loading,
    error,
    favoriteFor,
    isFavorite,
    isPending,
    toggle,
    remove,
    refresh,
  };
}
