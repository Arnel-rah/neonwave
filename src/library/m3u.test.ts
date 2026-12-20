import { describe, expect, it } from "vitest";

import type { Track } from "../types/music";
import { formatM3u, matchM3uToTracks, parseM3u } from "./m3u";

function track(overrides: Partial<Track> = {}): Track {
  return {
    id: "local-medicine",
    number: "01",
    title: "Medicine",
    artist: "Bring Me The Horizon",
    album: "amo",
    year: "2019",
    duration: 227,
    coverUrl: "",
    audioUrl: "blob:http://localhost/abc",
    ...overrides,
  };
}

describe("m3u", () => {
  it("formats a valid extended M3U with metadata paths for local files", () => {
    const output = formatM3u([
      track(),
      track({
        id: "local-after",
        number: "02",
        title: "After Hours",
        artist: "The Weeknd",
        album: "After Hours",
        duration: 201,
        audioUrl: "https://example.com/after.mp3",
      }),
    ]);

    expect(output.startsWith("#EXTM3U\n")).toBe(true);
    expect(output).toContain("#EXTINF:227,Bring Me The Horizon - Medicine\n");
    expect(output).toContain("Bring Me The Horizon - Medicine.mp3\n");
    expect(output).toContain("#EXTINF:201,The Weeknd - After Hours\n");
    expect(output).toContain("https://example.com/after.mp3\n");
  });

  it("parses BOM, CRLF, comments, and entries without tags", () => {
    const entries = parseM3u(
      "\uFEFF#EXTM3U\r\n" +
        "#PLAYLIST:test\r\n" +
        "#EXTINF:-1,Artist - Title\r\n" +
        "C:\\Music\\Artist - Title.mp3\r\n" +
        "\r\n" +
        "plain-file.mp3\r\n" +
        "#EXTINF:180,Only Title\r\n" +
        "other.mp3\r\n",
    );

    expect(entries).toEqual([
      { path: "C:\\Music\\Artist - Title.mp3", title: "Title", artist: "Artist" },
      { path: "plain-file.mp3" },
      { path: "other.mp3", duration: 180, title: "Only Title" },
    ]);
  });

  it("matches entries by EXTINF metadata and falls back to parsed paths", () => {
    const medicine = track();
    const after = track({
      id: "local-after",
      number: "02",
      title: "After Hours",
      artist: "The Weeknd",
      album: "After Hours",
    });
    const candidates = [medicine, after];

    const entries = parseM3u(
      "#EXTM3U\n" +
        "#EXTINF:227,Bring Me The Horizon - Medicine\n" +
        "unknown-location.mp3\n" +
        "#EXTINF:-1,The Weeknd - After Hours\n" +
        "02 - The Weeknd - After Hours.flac\n" +
        "#EXTINF:-1,Missing Song\n" +
        "missing.mp3\n",
    );

    expect(matchM3uToTracks(entries, candidates).map((item) => item.id)).toEqual([
      "local-medicine",
      "local-after",
    ]);
  });

  it("matches title-only entries when the title is unique and skips duplicates", () => {
    const medicine = track();
    const after = track({
      id: "local-after",
      number: "02",
      title: "After Hours",
      artist: "The Weeknd",
      album: "After Hours",
    });

    const entries = parseM3u(
      "#EXTINF:227,Medicine\n" +
        "a.mp3\n" +
        "#EXTINF:227,Medicine\n" +
        "b.mp3\n" +
        "#EXTINF:200,Shared\n" +
        "c.mp3\n",
    );
    const ambiguous = track({
      id: "other-shared",
      title: "Shared",
      artist: "Someone Else",
      album: "Elsewhere",
    });
    const anotherAmbiguous = track({
      id: "other-shared-2",
      title: "Shared",
      artist: "Another Artist",
      album: "Elsewhere",
    });

    expect(matchM3uToTracks(entries, [medicine, after]).map((item) => item.id)).toEqual([
      "local-medicine",
    ]);
    expect(
      matchM3uToTracks(entries, [medicine, after, ambiguous, anotherAmbiguous]).map(
        (item) => item.id,
      ),
    ).toEqual(["local-medicine"]);
  });

  it("ignores empty files and entries that match nothing", () => {
    expect(parseM3u("#EXTM3U\n\n")).toEqual([]);
    expect(matchM3uToTracks(parseM3u("#EXTM3U\nx.mp3\n"), [track()])).toEqual([]);
  });
});
