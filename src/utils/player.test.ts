import { describe, expect, it } from "vitest";
import { clamp, formatDuration } from "./player";

describe("formatDuration", () => {
  it("formats seconds into minutes and seconds", () => {
    expect(formatDuration(125)).toBe("2:05");
  });

  it("handles zero seconds", () => {
    expect(formatDuration(0)).toBe("0:00");
  });

  it("handles negative values", () => {
    expect(formatDuration(-10)).toBe("0:00");
  });

  it("floors decimal values", () => {
    expect(formatDuration(65.9)).toBe("1:05");
  });
});

describe("clamp", () => {
  it("keeps values inside the range", () => {
    expect(clamp(50, 0, 100)).toBe(50);
  });

  it("limits values below the minimum", () => {
    expect(clamp(-10, 0, 100)).toBe(0);
  });

  it("limits values above the maximum", () => {
    expect(clamp(150, 0, 100)).toBe(100);
  });
});
