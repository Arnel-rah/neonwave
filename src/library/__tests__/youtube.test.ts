import { describe, expect, it } from "vitest";

import { toTrackPayload } from "../../scrobbling/api";
import {
  isYoutubeVideoId,
  mapYoutubeTrack,
  mapYoutubeTracks,
  youtubeAudioPath,
  youtubeSearchPath,
} from "../youtube";

describe("youtube mapping", () => {
  it("maps YouTube results to playable youtube tracks", () => {
    const mapped = mapYoutubeTrack({
      id: "dQw4w9WgXcQ",
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      duration_s: 213,
      cover_url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    });

    expect(mapped.id).toBe("youtube-dQw4w9WgXcQ");
    expect(mapped.source).toBe("youtube");
    expect(mapped.externalId).toBe("dQw4w9WgXcQ");
    expect(mapped.audioUrl).toBe(youtubeAudioPath("dQw4w9WgXcQ"));
    expect(mapped.audioUrl).toContain("/discover/youtube/audio/dQw4w9WgXcQ");
    expect(mapped.duration).toBe(213);
  });

  it("falls back cover and ignores invalid search entries", () => {
    const mapped = mapYoutubeTrack({ id: "dQw4w9WgXcQ", title: "Solo", artist: "" });
    expect(mapped.artist).toBe("YouTube");
    expect(mapped.coverUrl).toContain("data:image/svg+xml");

    expect(mapYoutubeTracks({ results: [{ id: "bad", title: "Ignored" }] })).toEqual([]);
    expect(mapYoutubeTracks({})).toEqual([]);
    expect(mapYoutubeTracks(null)).toEqual([]);
  });

  it("validates video IDs and builds search paths", () => {
    expect(isYoutubeVideoId("dQw4w9WgXcQ")).toBe(true);
    expect(isYoutubeVideoId("not a video")).toBe(false);

    expect(youtubeSearchPath(" synth wave ", 999)).toBe(
      "/discover/youtube/search?q=synth+wave&limit=25",
    );
    expect(youtubeSearchPath("rick", 0)).toBe("/discover/youtube/search?q=rick&limit=1");
  });

  it("sends source and external_id in track payloads", () => {
    const payload = toTrackPayload({
      id: "youtube-dQw4w9WgXcQ",
      number: "",
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      album: "",
      year: "",
      duration: 213,
      coverUrl: "",
      source: "youtube",
      externalId: "dQw4w9WgXcQ",
    });
    expect(payload.source).toBe("youtube");
    expect(payload.external_id).toBe("dQw4w9WgXcQ");

    const catalogPayload = toTrackPayload({
      id: "local-1",
      number: "01",
      title: "Medicine",
      artist: "Bring Me The Horizon",
      album: "amo",
      year: "2019",
      duration: 227,
      coverUrl: "",
    });
    expect(catalogPayload.source).toBe("catalog");
    expect(catalogPayload.external_id).toBeNull();
  });
});
