import { describe, expect, it } from "vitest";

import type { Wrapped } from "../types/profile";
import { formatWrappedHour, formatWrappedSummary } from "./wrapped";

const sample: Wrapped = {
  year: 2026,
  scrobbles: 4,
  minutes: 8,
  unique_artists: 2,
  unique_tracks: 2,
  unique_albums: 2,
  active_days: 2,
  top_artists: [{ artist: "Artist", plays: 3, minutes: 5 }],
  top_tracks: [{ title: "Song", artist: "Artist", plays: 3 }],
  top_albums: [{ album: "Album", artist: "Artist", plays: 3, minutes: 5 }],
  busiest_day: { date: "2026-12-21", scrobbles: 3, minutes: 5 },
  top_hour: { hour: 21, scrobbles: 3 },
};

describe("formatWrappedHour", () => {
  it("formats hours in UTC", () => {
    expect(formatWrappedHour(0)).toBe("00:00 UTC");
    expect(formatWrappedHour(21)).toBe("21:00 UTC");
  });
});

describe("formatWrappedSummary", () => {
  it("builds a shareable text summary", () => {
    const summary = formatWrappedSummary(sample, "nel", "https://auralus.test/u/nel");

    expect(summary).toContain("My 2026 on Auralus (@nel)");
    expect(summary).toContain("4 listens · 8 min listened");
    expect(summary).toContain("Top artist: Artist (3 plays)");
    expect(summary).toContain("Top track: Song — Artist (3 plays)");
    expect(summary).toContain("Top album: Album — Artist (3 plays)");
    expect(summary).toContain("Busiest day: Dec 21, 2026 (3 listens)");
    expect(summary).toContain("Peak hour: 21:00 UTC");
    expect(summary).toContain("https://auralus.test/u/nel");
  });

  it("omits optional lines when the year has no top entries", () => {
    const empty: Wrapped = {
      ...sample,
      scrobbles: 0,
      minutes: 0,
      top_artists: [],
      top_tracks: [],
      top_albums: [],
      busiest_day: null,
      top_hour: null,
    };

    const summary = formatWrappedSummary(empty, "nel");

    expect(summary).toBe("My 2026 on Auralus (@nel)\n0 listens · 0 min listened");
  });
});
