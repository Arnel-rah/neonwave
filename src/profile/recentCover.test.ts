import { describe, expect, it } from "vitest";

import type { Track } from "../types/music";
import { buildLocalCoverIndex, findLocalCover } from "./recentCover";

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

describe("recentCover", () => {
  it("finds a local cover by exact track key", () => {
    const index = buildLocalCoverIndex([track()]);

    expect(
      findLocalCover(index, {
        title: "Medicine",
        artist: "Bring Me The Horizon",
        album: "amo",
      }),
    ).toBe("blob:cover");
  });

  it("falls back to title and artist when the album differs", () => {
    const index = buildLocalCoverIndex([track()]);

    expect(
      findLocalCover(index, {
        title: "medicine",
        artist: "bring me the horizon",
        album: "Compilation",
      }),
    ).toBe("blob:cover");
  });

  it("keeps the first cover and ignores tracks without artwork", () => {
    const index = buildLocalCoverIndex([
      track({ coverUrl: "" }),
      track({ coverUrl: "blob:first" }),
      track({ id: "local-2", coverUrl: "blob:second" }),
    ]);

    expect(
      findLocalCover(index, {
        title: "Medicine",
        artist: "Bring Me The Horizon",
        album: "amo",
      }),
    ).toBe("blob:first");
    expect(
      findLocalCover(index, {
        title: "Unknown",
        artist: "Nobody",
        album: "None",
      }),
    ).toBeNull();
  });
});
