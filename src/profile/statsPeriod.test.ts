import { describe, expect, it } from "vitest";

import { STATS_PERIOD_STORAGE_KEY, readStatsPeriod, saveStatsPeriod } from "./statsPeriod";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe("stats period persistence", () => {
  it("defaults to week when nothing is stored", () => {
    expect(readStatsPeriod(memoryStorage())).toBe("week");
  });

  it("saves and restores a valid period", () => {
    const storage = memoryStorage();
    saveStatsPeriod("month", storage);

    expect(storage.getItem(STATS_PERIOD_STORAGE_KEY)).toBe("month");
    expect(readStatsPeriod(storage)).toBe("month");
  });

  it("ignores invalid stored values", () => {
    const storage = memoryStorage();
    storage.setItem(STATS_PERIOD_STORAGE_KEY, "decade");

    expect(readStatsPeriod(storage)).toBe("week");
  });

  it("falls back safely when storage is unavailable", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };

    expect(readStatsPeriod(storage)).toBe("week");
    expect(() => saveStatsPeriod("year", storage)).not.toThrow();
  });
});
