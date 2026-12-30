import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../../lib/api";
import type { FavoriteItem } from "../../types/library";
import type { Track } from "../../types/music";
import { useFavorites } from "../useFavorites";

vi.mock("../../lib/api", () => ({ api: vi.fn() }));

const apiMock = vi.mocked(api);

function track(overrides: Partial<Track> = {}): Track {
  return {
    id: "local-1",
    number: "01",
    title: "Medicine",
    artist: "Bring Me The Horizon",
    album: "amo",
    year: "2019",
    duration: 227,
    coverUrl: "",
    audioUrl: "blob:audio",
    ...overrides,
  };
}

const favorite: FavoriteItem = {
  track_id: 7,
  number: "01",
  title: "Medicine",
  artist: "Bring Me The Horizon",
  subtitle: null,
  album: "amo",
  year: 2019,
  duration_s: 227,
  cover_url: null,
  favorited_at: "2026-12-20T10:00:00Z",
};

describe("useFavorites", () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  it("does not call the API for guests", () => {
    const { result } = renderHook(() => useFavorites(null));

    expect(result.current.items).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(apiMock).not.toHaveBeenCalled();
  });

  it("loads favorites for the authenticated user and matches tracks", async () => {
    apiMock.mockResolvedValueOnce({ items: [favorite] });

    const { result } = renderHook(() => useFavorites(1));
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(apiMock).toHaveBeenCalledWith("/favorites");
    expect(result.current.items).toHaveLength(1);
    expect(result.current.isFavorite(track())).toBe(true);
    expect(result.current.favoriteFor(track())?.track_id).toBe(7);
  });

  it("adds and removes a favorite", async () => {
    apiMock.mockResolvedValueOnce({ items: [] });
    const { result } = renderHook(() => useFavorites(1));
    await waitFor(() => expect(result.current.loading).toBe(false));

    apiMock.mockResolvedValueOnce({ track_id: 9 });
    await act(async () => {
      expect(await result.current.toggle(track())).toBe(true);
    });

    expect(apiMock).toHaveBeenLastCalledWith(
      "/favorites",
      expect.objectContaining({ method: "PUT" }),
    );
    expect(result.current.items[0]?.track_id).toBe(9);
    expect(result.current.isFavorite(track())).toBe(true);

    apiMock.mockResolvedValueOnce(undefined);
    await act(async () => {
      expect(await result.current.toggle(track())).toBe(true);
    });

    expect(apiMock).toHaveBeenLastCalledWith("/favorites/9", { method: "DELETE" });
    expect(result.current.items).toEqual([]);
    expect(result.current.isFavorite(track())).toBe(false);
  });

  it("keeps previous items and reports an error when a mutation fails", async () => {
    apiMock.mockResolvedValueOnce({ items: [favorite] });
    const { result } = renderHook(() => useFavorites(1));
    await waitFor(() => expect(result.current.loading).toBe(false));

    apiMock.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      expect(await result.current.toggle(track())).toBe(false);
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.error).toMatch(/Could not update favorites/);
  });

  it("matches YouTube favorites by external id without matching catalog homonyms", async () => {
    const youtubeFavorite: FavoriteItem = {
      ...favorite,
      track_id: 11,
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      album: "",
      year: null,
      duration_s: 213,
      source: "youtube",
      external_id: "dQw4w9WgXcQ",
    };
    apiMock.mockResolvedValueOnce({ items: [youtubeFavorite] });

    const { result } = renderHook(() => useFavorites(1));
    await waitFor(() => expect(result.current.loading).toBe(false));

    const youtubeTrack = track({
      id: "youtube-dQw4w9WgXcQ",
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      album: "",
      source: "youtube",
      externalId: "dQw4w9WgXcQ",
    });
    const catalogTrack = track({
      id: "local-2",
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      album: "",
    });

    expect(result.current.favoriteFor(youtubeTrack)?.track_id).toBe(11);
    expect(result.current.favoriteFor(catalogTrack)).toBeUndefined();

    apiMock.mockResolvedValueOnce({ track_id: 12 });
    await act(async () => {
      expect(await result.current.toggle(catalogTrack)).toBe(true);
    });
    const calls = apiMock.mock.calls;
    const [requestPath, requestInit] = calls[calls.length - 1];
    expect(requestPath).toBe("/favorites");
    expect(JSON.parse(String(requestInit?.body)).track).toEqual(
      expect.objectContaining({ source: "catalog", external_id: null }),
    );
  });

  it("removes a favorite by item", async () => {
    apiMock.mockResolvedValueOnce({ items: [favorite] });
    const { result } = renderHook(() => useFavorites(1));
    await waitFor(() => expect(result.current.loading).toBe(false));

    apiMock.mockResolvedValueOnce(undefined);
    await act(async () => {
      expect(await result.current.remove(favorite)).toBe(true);
    });

    expect(apiMock).toHaveBeenLastCalledWith("/favorites/7", { method: "DELETE" });
    expect(result.current.items).toEqual([]);
  });
});
