import { describe, expect, it } from "vitest";

import type { FavoriteItem, PlaylistTrackItem } from "../types/library";
import type { Track } from "../types/music";
import {
  apiTrackToTrack,
  favoriteItemToTrack,
  playlistTrackToTrack,
  resolvePlayableTrack,
  trackKey,
} from "./trackMapping";

function track(overrides: Partial<Track> = {}): Track {
  return {
    id: "local-1",
    number: "01",
    title: "Medicine",
    artist: "Bring Me The Horizon",
    album: "amo",
    year: "2019",
    duration: 227,
    coverUrl: "blob:cover",
    audioUrl: "blob:audio",
    ...overrides,
  };
}

const remoteFields = {
  number: "01",
  title: "Medicine",
  artist: "Bring Me The Horizon",
  subtitle: null,
  album: "amo",
  year: 2019,
  duration_s: 227,
  cover_url: "https://example.com/cover.jpg",
};

describe("trackMapping", () => {
  it("normalizes keys without depending on case or surrounding spaces", () => {
    expect(trackKey(track())).toBe(
      trackKey(track({ title: " medicine ", artist: "BRING ME THE HORIZON" })),
    );
    expect(trackKey(track({ album: "OTHER" }))).not.toBe(trackKey(track()));
  });

  it("prefers catalog tracks that have a playable audioUrl", () => {
    const remote = track({ id: "remote-1", audioUrl: undefined });
    const local = track({ id: "local-1" });
    const catalog = [remote, local];

    expect(resolvePlayableTrack(remote, catalog).id).toBe("local-1");
  });

  it("falls back to a loose title and artist match", () => {
    const remote = track({ id: "remote-1", album: "Compilation", audioUrl: undefined });
    const local = track({ id: "local-1", album: "amo" });

    expect(resolvePlayableTrack(remote, [local]).id).toBe("local-1");
  });

  it("returns the original track when nothing matches", () => {
    const remote = track({ id: "remote-1", title: "Unknown", audioUrl: undefined });

    expect(resolvePlayableTrack(remote, [track()])).toBe(remote);
  });

  it("never substitutes a catalog track for a YouTube track", () => {
    const youtube = track({
      id: "youtube-dQw4w9WgXcQ",
      source: "youtube",
      externalId: "dQw4w9WgXcQ",
      audioUrl: "https://api.example.com/api/v1/discover/youtube/audio/dQw4w9WgXcQ",
    });

    expect(resolvePlayableTrack(youtube, [track()])).toBe(youtube);
  });

  it("converts API tracks and uses a fallback cover when missing", () => {
    const converted = apiTrackToTrack({ ...remoteFields, cover_url: null }, 42);
    expect(converted.id).toBe("remote-42");
    expect(converted.year).toBe("2019");
    expect(converted.coverUrl.startsWith("data:image/svg+xml")).toBe(true);

    const favorite: FavoriteItem = {
      ...remoteFields,
      track_id: 7,
      favorited_at: "2026-12-20T10:00:00Z",
    };
    expect(favoriteItemToTrack(favorite).id).toBe("remote-7");

    const playlistTrack: PlaylistTrackItem = {
      ...remoteFields,
      id: 9,
      position: 1,
      added_at: "2026-12-20T10:00:00Z",
    };
    expect(playlistTrackToTrack(playlistTrack).id).toBe("remote-9");
  });

  it("rebuilds playable audio URLs for stored YouTube tracks", () => {
    const youtubeFields = {
      ...remoteFields,
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      album: "",
      year: null,
      duration_s: 213,
      source: "youtube" as const,
      external_id: "dQw4w9WgXcQ",
    };

    const favorite = favoriteItemToTrack({
      ...youtubeFields,
      track_id: 7,
      favorited_at: "2026-12-20T10:00:00Z",
    });
    expect(favorite.id).toBe("youtube-dQw4w9WgXcQ");
    expect(favorite.source).toBe("youtube");
    expect(favorite.externalId).toBe("dQw4w9WgXcQ");
    expect(favorite.audioUrl).toContain("/discover/youtube/audio/dQw4w9WgXcQ");

    const playlistTrack = playlistTrackToTrack({
      ...youtubeFields,
      id: 9,
      position: 1,
      added_at: "2026-12-20T10:00:00Z",
    });
    expect(playlistTrack.id).toBe("youtube-dQw4w9WgXcQ");
    expect(playlistTrack.audioUrl).toContain("/discover/youtube/audio/dQw4w9WgXcQ");
  });
});
