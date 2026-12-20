import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../../lib/api";
import type { PlaylistSummary } from "../../types/library";
import { usePlaylists } from "../usePlaylists";

vi.mock("../../lib/api", () => ({ api: vi.fn() }));

const apiMock = vi.mocked(api);

const playlist: PlaylistSummary = {
  id: 1,
  name: "Late night",
  description: "",
  is_public: true,
  track_count: 2,
  cover_url: null,
  created_at: "2026-12-20T10:00:00Z",
  updated_at: "2026-12-20T10:00:00Z",
};

describe("usePlaylists", () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  it("does not call the API for guests", () => {
    const { result } = renderHook(() => usePlaylists(null));

    expect(result.current.items).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(apiMock).not.toHaveBeenCalled();
  });

  it("loads playlists for the authenticated user", async () => {
    apiMock.mockResolvedValueOnce({ items: [playlist] });

    const { result } = renderHook(() => usePlaylists(1));
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(apiMock).toHaveBeenCalledWith("/playlists");
    expect(result.current.items).toEqual([playlist]);
  });

  it("creates, updates, and removes playlists", async () => {
    apiMock.mockResolvedValueOnce({ items: [] });
    const { result } = renderHook(() => usePlaylists(1));
    await waitFor(() => expect(result.current.loading).toBe(false));

    apiMock.mockResolvedValueOnce(playlist);
    let created: PlaylistSummary | null = null;
    await act(async () => {
      created = await result.current.create("Late night");
    });
    expect(created).toEqual(playlist);
    expect(apiMock).toHaveBeenLastCalledWith(
      "/playlists",
      expect.objectContaining({ method: "POST" }),
    );
    expect(result.current.items).toEqual([playlist]);

    const renamed = { ...playlist, name: "Morning", is_public: false };
    apiMock.mockResolvedValueOnce(renamed);
    await act(async () => {
      await result.current.update(1, { name: "Morning", is_public: false });
    });
    expect(apiMock).toHaveBeenLastCalledWith(
      "/playlists/1",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(result.current.items[0]?.name).toBe("Morning");

    apiMock.mockResolvedValueOnce(undefined);
    await act(async () => {
      expect(await result.current.remove(1)).toBe(true);
    });
    expect(apiMock).toHaveBeenLastCalledWith("/playlists/1", { method: "DELETE" });
    expect(result.current.items).toEqual([]);
  });

  it("keeps previous items and reports an error when deleting fails", async () => {
    apiMock.mockResolvedValueOnce({ items: [playlist] });
    const { result } = renderHook(() => usePlaylists(1));
    await waitFor(() => expect(result.current.loading).toBe(false));

    apiMock.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      expect(await result.current.remove(1)).toBe(false);
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.error).toMatch(/Could not delete playlist/);
  });
});
