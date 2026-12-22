import { describe, expect, it } from "vitest";

import type { JamendoTrack } from "../jamendo";
import {
  jamendoAudioPath,
  jamendoTracksPath,
  jamendoTrendsPath,
  mapJamendoTrack,
  mapJamendoTracks,
} from "../jamendo";

const track: JamendoTrack = {
  id: 123,
  name: "Afterglow",
  artist_name: "Neon Artist",
  album_name: "Midnight Drive",
  duration: 240,
  image: "https://example.com/cover.jpg",
  audio: "https://example.com/stream.mp3",
  audiodownload: "https://example.com/download.mp3",
  license: "cc-by",
  share_url: "https://www.jamendo.com/track/123",
  release_date: "2020-05-01",
};

describe("mapJamendoTrack", () => {
  it("maps Jamendo fields to a Track", () => {
    const mapped = mapJamendoTrack(track);

    expect(mapped.id).toBe("jamendo-123");
    expect(mapped.title).toBe("Afterglow");
    expect(mapped.artist).toBe("Neon Artist");
    expect(mapped.album).toBe("Midnight Drive");
    expect(mapped.year).toBe("2020");
    expect(mapped.duration).toBe(240);
    expect(mapped.coverUrl).toBe("https://example.com/cover.jpg");
    expect(mapped.audioUrl).toContain("/discover/jamendo/audio/123");
  });

  it("falls back cover and audio when missing", () => {
    const mapped = mapJamendoTrack({ id: 1, name: "Solo", artist_name: "Solo Artist" });

    expect(mapped.audioUrl).toContain("/discover/jamendo/audio/1");
    expect(mapped.coverUrl).toContain("SA");
  });
});

describe("jamendoAudioPath", () => {
  it("builds the proxy audio URL for a Jamendo track", () => {
    expect(jamendoAudioPath(123)).toContain("/discover/jamendo/audio/123");
    expect(jamendoAudioPath("abc-42")).toContain("/discover/jamendo/audio/abc-42");
  });
});

describe("mapJamendoTracks", () => {
  it("maps results array and ignores missing results", () => {
    expect(mapJamendoTracks({ results: [track] })).toHaveLength(1);
    expect(mapJamendoTracks({})).toEqual([]);
    expect(mapJamendoTracks(null)).toEqual([]);
    expect(mapJamendoTracks(undefined)).toEqual([]);
  });
});

describe("jamendoTracksPath", () => {
  it("builds search path with defaults", () => {
    expect(jamendoTracksPath({ q: "synthwave" })).toBe(
      "/discover/jamendo/tracks?format=json&limit=10&audioformat=mp32&search=synthwave",
    );
  });

  it("includes tags, offset and custom limit", () => {
    expect(jamendoTracksPath({ tags: "rock", limit: 20, offset: 5, audioformat: "ogg" })).toBe(
      "/discover/jamendo/tracks?format=json&limit=20&audioformat=ogg&tags=rock&offset=5",
    );
  });

  it("clamps limit", () => {
    expect(jamendoTracksPath({ limit: 999 })).toContain("limit=50");
    expect(jamendoTracksPath({ limit: 0 })).toContain("limit=1");
  });
});

describe("jamendoTrendsPath", () => {
  it("builds weekly trends path", () => {
    expect(jamendoTrendsPath({ period: "week" })).toBe(
      "/discover/jamendo/trends?format=json&limit=10&order=listens_week&audioformat=mp32",
    );
  });

  it("maps year/all to total", () => {
    expect(jamendoTrendsPath({ period: "year" })).toContain("order=listens_total");
    expect(jamendoTrendsPath({ period: "all" })).toContain("order=listens_total");
  });
});
