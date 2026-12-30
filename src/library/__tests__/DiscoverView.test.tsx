import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../../lib/api";
import type { PlaylistDetail, PublicPlaylist } from "../../types/library";
import type { Track } from "../../types/music";
import type { PublicTrends } from "../../types/trends";
import { DiscoverView } from "../DiscoverView";

vi.mock("../../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/api")>();
  return { ...actual, api: vi.fn() };
});

const apiMock = vi.mocked(api);

const currentTrack: Track = {
  id: "local-1",
  number: "01",
  title: "Medicine",
  artist: "Bring Me The Horizon",
  album: "amo",
  year: "2019",
  duration: 227,
  coverUrl: "",
  audioUrl: "blob:audio",
};

const publicPlaylist: PublicPlaylist = {
  id: 5,
  name: "Neon Nights",
  description: "Synthwave mix",
  is_public: true,
  track_count: 1,
  cover_url: null,
  created_at: "2026-12-20T10:00:00Z",
  updated_at: "2026-12-20T12:00:00Z",
  owner_username: "nel",
  owner_display_name: "Nel",
  owner_avatar_url: null,
};

const detail: PlaylistDetail = {
  ...publicPlaylist,
  owner: { username: "nel", display_name: "Nel", avatar_url: null },
  tracks: [
    {
      id: 11,
      position: 1,
      added_at: "2026-12-20T12:00:00Z",
      number: "01",
      title: "Medicine",
      artist: "Bring Me The Horizon",
      subtitle: null,
      album: "amo",
      year: 2019,
      duration_s: 227,
      cover_url: null,
    },
  ],
};

const jamendoTrack = {
  id: 123,
  name: "Afterglow",
  artist_name: "Neon Artist",
  album_name: "Midnight Drive",
  duration: 240,
  image: "https://example.com/cover.jpg",
  release_date: "2020-05-01",
};

const trends: PublicTrends = {
  period: "week",
  scrobbles: 0,
  listeners: 0,
  artists: 0,
  albums: 0,
  top_artists: [],
  top_albums: [],
  top_tracks: [],
};

function mockApi({ youtubeEnabled = false }: { youtubeEnabled?: boolean } = {}) {
  apiMock.mockImplementation(((path: string) => {
    if (path === "/discover/youtube/status") {
      return Promise.resolve({ enabled: youtubeEnabled });
    }
    if (path.startsWith("/discover/youtube/search")) {
      return Promise.resolve({
        results: [
          {
            id: "dQw4w9WgXcQ",
            title: "Never Gonna Give You Up",
            artist: "Rick Astley",
            album: "",
            duration_s: 213,
            cover_url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
          },
        ],
      });
    }
    if (path.startsWith("/discover/trends")) {
      return Promise.resolve(trends);
    }
    if (path.startsWith("/discover/jamendo/tracks")) {
      return Promise.resolve({ results: [jamendoTrack] });
    }
    if (path.startsWith("/discover/jamendo/trends")) {
      return Promise.resolve({ results: [jamendoTrack] });
    }
    if (path.startsWith("/discover/playlists")) {
      return Promise.resolve({ items: [publicPlaylist] });
    }
    if (path === "/playlists/5") {
      return Promise.resolve(detail);
    }
    return Promise.reject(new Error(`Unexpected path: ${path}`));
  }) as typeof api);
}

describe("DiscoverView", () => {
  beforeEach(() => {
    apiMock.mockReset();
    window.history.replaceState(null, "", "/");
    mockApi();
  });

  it("lists public playlists and opens a playlist to play its tracks", async () => {
    const onPlayQueue = vi.fn();
    render(
      <DiscoverView
        currentTrack={currentTrack}
        onPlayQueue={onPlayQueue}
        initialPlaylistId={null}
        onInitialPlaylistConsumed={vi.fn()}
      />,
    );

    expect(await screen.findByText("Neon Nights")).toBeTruthy();
    expect(screen.getByText("Public trends")).toBeTruthy();
    expect(screen.getByText("Jamendo")).toBeTruthy();
    expect(apiMock).toHaveBeenCalledWith(expect.stringContaining("/discover/jamendo/trends"));
    expect(await screen.findByText("Afterglow")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Afterglow/ }));
    expect(onPlayQueue).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          audioUrl: expect.stringContaining("/discover/jamendo/audio/123"),
        }),
      ],
      0,
    );
    expect(screen.getByText("Community playlists")).toBeTruthy();
    expect(screen.getByText("@nel")).toBeTruthy();

    fireEvent.click(screen.getByText("Neon Nights"));

    expect(await screen.findByText("Medicine")).toBeTruthy();
    expect(window.location.search).toBe("?playlist=5");

    const ownerLink = screen.getByRole("link", { name: /nel/i });
    expect(ownerLink.getAttribute("href")).toBe("/u/nel");

    fireEvent.click(screen.getByRole("button", { name: /play all/i }));

    expect(onPlayQueue).toHaveBeenCalledWith(
      [expect.objectContaining({ id: "remote-11", title: "Medicine", duration: 227 })],
      0,
    );

    fireEvent.click(screen.getByRole("button", { name: /all playlists/i }));
    await waitFor(() => expect(screen.getByText("Discover")).toBeTruthy());
    expect(window.location.search).toBe("");
  });

  it("opens a shared playlist directly and consumes the deep link", async () => {
    const onInitialPlaylistConsumed = vi.fn();
    render(
      <DiscoverView
        currentTrack={currentTrack}
        onPlayQueue={vi.fn()}
        initialPlaylistId={5}
        onInitialPlaylistConsumed={onInitialPlaylistConsumed}
      />,
    );

    expect(await screen.findByText("Medicine")).toBeTruthy();
    expect(screen.getAllByText("Neon Nights").length).toBeGreaterThan(0);
    await waitFor(() => expect(onInitialPlaylistConsumed).toHaveBeenCalledTimes(1));
  });

  it("searches and queues YouTube tracks when the integration is enabled", async () => {
    mockApi({ youtubeEnabled: true });
    const onPlayQueue = vi.fn();
    render(
      <DiscoverView
        currentTrack={currentTrack}
        onPlayQueue={onPlayQueue}
        initialPlaylistId={null}
        onInitialPlaylistConsumed={vi.fn()}
      />,
    );

    const youtubeButton = await screen.findByRole("button", { name: "YouTube" });
    fireEvent.click(youtubeButton);

    const input = screen.getByPlaceholderText("Search YouTube tracks…");
    fireEvent.change(input, { target: { value: "rick" } });

    await waitFor(
      () =>
        expect(apiMock).toHaveBeenCalledWith(expect.stringContaining("/discover/youtube/search")),
      { timeout: 2000 },
    );
    expect(await screen.findByText("Never Gonna Give You Up")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Never Gonna Give You Up/ }));
    expect(onPlayQueue).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          id: "youtube-dQw4w9WgXcQ",
          source: "youtube",
          externalId: "dQw4w9WgXcQ",
          audioUrl: expect.stringContaining("/discover/youtube/audio/dQw4w9WgXcQ"),
        }),
      ],
      0,
    );
  });

  it("shows an error when the playlist cannot be loaded", async () => {
    apiMock.mockImplementation(((path: string) => {
      if (path === "/discover/youtube/status") {
        return Promise.resolve({ enabled: false });
      }
      if (path.startsWith("/discover/jamendo")) {
        return Promise.resolve({ results: [] });
      }
      if (path.startsWith("/discover/trends")) {
        return Promise.resolve(trends);
      }
      return Promise.reject(new Error("offline"));
    }) as typeof api);
    render(
      <DiscoverView
        currentTrack={currentTrack}
        onPlayQueue={vi.fn()}
        initialPlaylistId={null}
        onInitialPlaylistConsumed={vi.fn()}
      />,
    );

    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
