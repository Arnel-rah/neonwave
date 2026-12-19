import { describe, expect, it } from "vitest";

import { buildFallbackBars } from "../useWaveform";

describe("buildFallbackBars", () => {
  it("returns deterministic bars within bounds for a given seedKey", () => {
    const a = buildFallbackBars(36, "track-alpha");
    const b = buildFallbackBars(36, "track-alpha");
    const c = buildFallbackBars(36, "track-beta");

    expect(a).toHaveLength(36);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);

    for (const value of a) {
      expect(value).toBeGreaterThanOrEqual(14);
      expect(value).toBeLessThanOrEqual(96);
    }
  });
});
