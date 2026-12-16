import { describe, expect, it } from "vitest";
import { listenedDelta, scrobbleThreshold } from "./rules";

describe("scrobbleThreshold", () => {
  it("is half of the track", () => {
    expect(scrobbleThreshold(200)).toBe(100);
  });

  it("rounds odd durations down, like the backend", () => {
    expect(scrobbleThreshold(227)).toBe(113);
  });

  it("is capped at four minutes", () => {
    expect(scrobbleThreshold(600)).toBe(240);
  });

  it("never counts tracks of 30 seconds or less", () => {
    expect(scrobbleThreshold(30)).toBe(Number.POSITIVE_INFINITY);
    expect(scrobbleThreshold(20)).toBe(Number.POSITIVE_INFINITY);
    expect(scrobbleThreshold(31)).toBe(15);
  });
});

describe("listenedDelta", () => {
  it("counts nothing for the first update", () => {
    expect(listenedDelta(null, 114)).toBe(0);
  });

  it("counts normal playback", () => {
    expect(listenedDelta(10, 11)).toBe(1);
    expect(listenedDelta(10, 12)).toBe(2);
  });

  it("ignores seeks forward and backward", () => {
    expect(listenedDelta(10, 70)).toBe(0);
    expect(listenedDelta(70, 10)).toBe(0);
  });

  it("counts nothing while paused", () => {
    expect(listenedDelta(10, 10)).toBe(0);
  });
});
