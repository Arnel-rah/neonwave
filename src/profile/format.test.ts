import { describe, expect, it } from "vitest";
import { formatMinutes } from "./format";

describe("formatMinutes", () => {
  it("shows minutes under an hour", () => {
    expect(formatMinutes(0)).toBe("0 min");
    expect(formatMinutes(59)).toBe("59 min");
  });

  it("shows whole hours", () => {
    expect(formatMinutes(120)).toBe("2 h");
  });

  it("shows hours and minutes", () => {
    expect(formatMinutes(412)).toBe("6 h 52 min");
  });
});
