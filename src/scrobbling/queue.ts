import { ApiError } from "../lib/api";
import { postScrobble, type ScrobblePayload } from "./api";

const STORAGE_KEY = "auralus:scrobble-queue";
const MAX_QUEUE = 100;
const RETRY_DELAY_MS = 60_000;

interface QueuedScrobble {
  id: string;
  userId: number;
  payload: ScrobblePayload;
}

function isQueued(value: unknown): value is QueuedScrobble {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.userId === "number" &&
    typeof item.payload === "object" &&
    item.payload !== null
  );
}

function loadQueue(): QueuedScrobble[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isQueued) : [];
  } catch {
    return [];
  }
}

function saveQueue(items: QueuedScrobble[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(-MAX_QUEUE)));
    return true;
  } catch {
    return false;
  }
}

function isRetryable(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 401 || error.status === 429 || error.status >= 500;
  }
  return true;
}

let flushing = false;

export async function flushQueue(userId: number): Promise<void> {
  if (flushing) return;
  flushing = true;
  const done = new Set<string>();
  try {
    for (const item of loadQueue()) {
      if (item.userId !== userId) continue;
      try {
        await postScrobble(item.payload);
        done.add(item.id);
      } catch (error) {
        if (isRetryable(error)) break;
        done.add(item.id);
      }
    }
  } finally {
    if (done.size > 0) {
      saveQueue(loadQueue().filter((item) => !done.has(item.id)));
    }
    flushing = false;
  }
}

export async function submitScrobble(userId: number, payload: ScrobblePayload): Promise<void> {
  try {
    await postScrobble(payload);
    void flushQueue(userId);
  } catch (error) {
    if (!isRetryable(error)) return;
    const saved = saveQueue([...loadQueue(), { id: crypto.randomUUID(), userId, payload }]);
    if (saved) {
      window.setTimeout(() => void flushQueue(userId), RETRY_DELAY_MS);
    }
  }
}
