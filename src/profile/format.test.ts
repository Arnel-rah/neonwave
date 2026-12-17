import { describe, expect, it } from "vitest";
import { formatMinutes, parseUsername } from "./format";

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

describe("parseUsername", () => {
  it("normalizes case, spaces and a leading @", () => {
    expect(parseUsername("  @Nel ")).toBe("nel");
  });

  it("rejects invalid usernames", () => {
    expect(parseUsername("ab")).toBeNull();
    expect(parseUsername("nel rah")).toBeNull();
    expect(parseUsername("")).toBeNull();
  });
});
