import { describe, expect, it } from "vitest";

import { readSharedPlaylistId, syncSharedPlaylistParam } from "./discoverLink";

describe("discoverLink", () => {
  it("reads valid playlist ids from the query string", () => {
    expect(readSharedPlaylistId("?playlist=42")).toBe(42);
    expect(readSharedPlaylistId("?playlist=7&foo=bar")).toBe(7);
  });

  it("ignores missing or invalid playlist ids", () => {
    expect(readSharedPlaylistId("")).toBeNull();
    expect(readSharedPlaylistId("?playlist=abc")).toBeNull();
    expect(readSharedPlaylistId("?playlist=0")).toBeNull();
    expect(readSharedPlaylistId("?playlist=-3")).toBeNull();
  });

  it("writes and removes the playlist parameter", () => {
    window.history.replaceState(null, "", "/");
    syncSharedPlaylistParam(9);
    expect(window.location.search).toBe("?playlist=9");
    syncSharedPlaylistParam(null);
    expect(window.location.search).toBe("");
  });
});
