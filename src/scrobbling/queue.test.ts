import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../lib/api";
import { postScrobble, type ScrobblePayload } from "./api";
import { flushQueue, submitScrobble } from "./queue";

vi.mock("./api", () => ({
  postScrobble: vi.fn(),
}));

const STORAGE_KEY = "auralus:scrobble-queue";

const samplePayload: ScrobblePayload = {
  track: {
    number: "01",
    title: "Medicine",
    artist: "Bring Me The Horizon",
    subtitle: null,
    album: "amo",
    year: 2019,
    duration_s: 227,
    cover_url: "https://example.com/cover.jpg",
  },
  played_at: "2026-12-18T15:00:00.000Z",
  listened_s: 120,
};

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("scrobble queue", () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal("window", {
      localStorage: storage,
      setTimeout: globalThis.setTimeout.bind(globalThis),
    });
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("queues a scrobble on retryable errors (5xx / network) and flushes later", async () => {
    vi.mocked(postScrobble).mockRejectedValueOnce(new ApiError(503, "unavailable", "down"));

    await submitScrobble(1, samplePayload);

    const stored = JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]");
    expect(stored).toHaveLength(1);
    expect(stored[0].userId).toBe(1);

    vi.mocked(postScrobble).mockResolvedValueOnce({ id: 42 });
    await flushQueue(1);

    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(0);
  });

  it("drops non-retryable 422 errors without queuing", async () => {
    vi.mocked(postScrobble).mockRejectedValueOnce(
      new ApiError(422, "scrobble_too_short", "too short"),
    );

    await submitScrobble(1, samplePayload);

    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("isolates queued items by userId during flush", async () => {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: "a", userId: 1, payload: samplePayload },
        { id: "b", userId: 2, payload: samplePayload },
      ]),
    );

    vi.mocked(postScrobble).mockResolvedValue({ id: 10 });
    await flushQueue(1);

    expect(postScrobble).toHaveBeenCalledTimes(1);
    const remaining = JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]");
    expect(remaining).toHaveLength(1);
    expect(remaining[0].userId).toBe(2);
  });

  it("survives localStorage quota errors without locking flushQueue", async () => {
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });

    vi.mocked(postScrobble).mockRejectedValueOnce(new Error("network error"));
    await submitScrobble(1, samplePayload);

    vi.mocked(storage.setItem).mockRestore();

    vi.mocked(postScrobble).mockResolvedValueOnce({ id: 99 });
    await expect(flushQueue(1)).resolves.toBeUndefined();
  });
});
