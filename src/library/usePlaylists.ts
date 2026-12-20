import { useCallback, useEffect, useState } from "react";

import { api } from "../lib/api";
import type { PlaylistSummary } from "../types/library";

export interface PlaylistUpdate {
  name?: string;
  description?: string;
  is_public?: boolean;
}

interface PlaylistsData {
  owner: number | null;
  items: PlaylistSummary[];
  error: string | null;
}

export interface PlaylistsState {
  items: PlaylistSummary[];
  loading: boolean;
  error: string | null;
  create: (
    name: string,
    description?: string,
    isPublic?: boolean,
  ) => Promise<PlaylistSummary | null>;
  update: (id: number, patch: PlaylistUpdate) => Promise<PlaylistSummary | null>;
  remove: (id: number) => Promise<boolean>;
  refresh: () => void;
}

export function usePlaylists(userId: number | null): PlaylistsState {
  const [data, setData] = useState<PlaylistsData>({
    owner: null,
    items: [],
    error: null,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;

    api<{ items: PlaylistSummary[] }>("/playlists")
      .then((response) => {
        if (cancelled) return;
        setData({ owner: userId, items: response.items, error: null });
      })
      .catch(() => {
        if (cancelled) return;
        setData((previous) => ({
          owner: userId,
          items: previous.owner === userId ? previous.items : [],
          error: "Could not load playlists.",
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
  const items = isCurrentUser ? data.items : [];
  const loading = userId !== null && !isCurrentUser;
  const error = isCurrentUser ? data.error : null;

  const applyItems = useCallback(
    (updater: (items: PlaylistSummary[]) => PlaylistSummary[]) => {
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

  const create = useCallback(
    async (name: string, description = "", isPublic = true): Promise<PlaylistSummary | null> => {
      if (userId === null) return null;
      try {
        const playlist = await api<PlaylistSummary>("/playlists", {
          method: "POST",
          body: JSON.stringify({ name, description, is_public: isPublic }),
        });
        applyItems((previous) => [playlist, ...previous]);
        return playlist;
      } catch {
        setFailure("Could not create playlist. Please try again.");
        return null;
      }
    },
    [userId, applyItems, setFailure],
  );

  const update = useCallback(
    async (id: number, patch: PlaylistUpdate): Promise<PlaylistSummary | null> => {
      if (userId === null) return null;
      try {
        const updated = await api<PlaylistSummary>(`/playlists/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        applyItems((previous) => previous.map((item) => (item.id === id ? updated : item)));
        return updated;
      } catch {
        setFailure("Could not update playlist. Please try again.");
        return null;
      }
    },
    [userId, applyItems, setFailure],
  );

  const remove = useCallback(
    async (id: number): Promise<boolean> => {
      if (userId === null) return false;
      try {
        await api<void>(`/playlists/${id}`, { method: "DELETE" });
        applyItems((previous) => previous.filter((item) => item.id !== id));
        return true;
      } catch {
        setFailure("Could not delete playlist. Please try again.");
        return false;
      }
    },
    [userId, applyItems, setFailure],
  );

  return { items, loading, error, create, update, remove, refresh };
}
