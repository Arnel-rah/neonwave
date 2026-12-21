import { describe, expect, it } from "vitest";

import {
  TRENDS_PERIOD_STORAGE_KEY,
  artistInitials,
  readTrendsPeriod,
  saveTrendsPeriod,
} from "./trends";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe("trends period persistence", () => {
  it("defaults to week when nothing is stored", () => {
    expect(readTrendsPeriod(memoryStorage())).toBe("week");
  });

  it("saves and restores a valid period", () => {
    const storage = memoryStorage();
    saveTrendsPeriod("month", storage);

    expect(storage.getItem(TRENDS_PERIOD_STORAGE_KEY)).toBe("month");
    expect(readTrendsPeriod(storage)).toBe("month");
  });

  it("ignores invalid values and unavailable storage", () => {
    const storage = memoryStorage();
    storage.setItem(TRENDS_PERIOD_STORAGE_KEY, "decade");
    expect(readTrendsPeriod(storage)).toBe("week");

    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readTrendsPeriod(blocked)).toBe("week");
    expect(() => saveTrendsPeriod("year", blocked)).not.toThrow();
  });
});

describe("artistInitials", () => {
  it("uses up to two initials and falls back for empty names", () => {
    expect(artistInitials("Bring Me The Horizon")).toBe("BM");
    expect(artistInitials("Adele")).toBe("A");
    expect(artistInitials("   ")).toBe("?");
  });
});
