import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearPersistedTracks,
  hydratePersistedTrack,
  loadPersistedTracks,
  savePersistedTracks,
  type PersistedTrackRecord,
  revokeObjectUrls,
} from "./libraryDb";
import { importLocalFolder } from "./localLibrary";

class MockAudio {
  duration = 240;
  preload = "";
  private listeners = new Map<string, Set<() => void>>();
  private source = "";

  get src() {
    return this.source;
  }

  set src(value: string) {
    this.source = value;
    if (value) {
      queueMicrotask(() => this.emit("loadedmetadata"));
    }
  }

  addEventListener(type: string, listener: () => void) {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: () => void) {
    this.listeners.get(type)?.delete(listener);
  }

  removeAttribute() {
    this.source = "";
  }

  load() {}

  private emit(type: string) {
    this.listeners.get(type)?.forEach((listener) => listener());
  }
}

function namedFile(name: string, relativePath: string, lastModified: number): File {
  const file = new File([`content-${name}`], name, {
    type: "audio/mpeg",
    lastModified,
  });
  Object.defineProperty(file, "webkitRelativePath", { value: relativePath });
  return file;
}

describe("local library persistence", () => {
  beforeEach(async () => {
    await clearPersistedTracks();
    vi.stubGlobal("Audio", MockAudio);
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      (value: Blob | MediaSource) => `blob:mock-${(value as File).name ?? "blob"}`,
    );
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps source files aligned with the sorted tracks", async () => {
    const second = namedFile("02 - Artist - Second.mp3", "Album/02 - Artist - Second.mp3", 2);
    const first = namedFile("01 - Artist - First.mp3", "Album/01 - Artist - First.mp3", 1);

    const result = await importLocalFolder([second, first] as unknown as FileList);

    expect(result.tracks.map((track) => track.title)).toEqual(["First", "Second"]);
    expect(result.sourceFiles).toHaveLength(2);
    expect(result.sourceFiles[0]).toBe(first);
    expect(result.sourceFiles[1]).toBe(second);
    expect(result.tracks[0].audioUrl).toBe(`blob:mock-${first.name}`);
    expect(result.coverBlobs).toHaveLength(2);
  });

  it("imports large batches concurrently while preserving sorted order", async () => {
    const files = Array.from({ length: 10 }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return namedFile(
        `${number} - Artist - Track ${number}.mp3`,
        `Album/${number} - Artist - Track ${number}.mp3`,
        index + 1,
      );
    }).reverse();

    const result = await importLocalFolder(files as unknown as FileList);

    expect(result.tracks.map((track) => track.title)).toEqual(
      Array.from({ length: 10 }, (_, index) => `Track ${String(index + 1).padStart(2, "0")}`),
    );
    expect(result.tracks.map((track) => track.number)).toEqual(
      Array.from({ length: 10 }, (_, index) => String(index + 1).padStart(2, "0")),
    );
    expect(result.sourceFiles).toHaveLength(10);
    expect(result.sourceFiles[0]).toBe(files[files.length - 1]);
    expect(result.coverBlobs).toHaveLength(10);
  });

  it("hydrates persisted records with their own metadata and a fallback cover", async () => {
    const file = namedFile("02 - Artist - Second.mp3", "Album/02 - Artist - Second.mp3", 2);
    const record: PersistedTrackRecord = {
      id: "local-Album/02 - Artist - Second.mp3-1-2",
      title: "Second",
      artist: "Artist",
      album: "Album",
      number: "02",
      year: "2024",
      duration: 240,
      relativePath: "Album/02 - Artist - Second.mp3",
      size: file.size,
      lastModified: 2,
      fileData: await file.arrayBuffer(),
      fileName: file.name,
      fileType: file.type,
      importedAt: 2,
    };

    const hydrated = hydratePersistedTrack(record);
    expect(hydrated).not.toBeNull();
    if (!hydrated) return;

    const { track } = hydrated;
    expect(track.id).toBe(record.id);
    expect(track.title).toBe("Second");
    expect(track.audioUrl).toBe(`blob:mock-${file.name}`);
    expect(track.coverUrl.startsWith("data:image/svg+xml")).toBe(true);
  });

  it("hydrates legacy records storing file as Blob", () => {
    const legacyBlob = new Blob(["legacy-audio"], { type: "audio/mpeg" });
    const record: PersistedTrackRecord = {
      id: "legacy-1",
      title: "Legacy Track",
      artist: "Artist",
      album: "Album",
      number: "01",
      year: "2024",
      duration: 180,
      relativePath: "Album/legacy.mp3",
      size: legacyBlob.size,
      lastModified: 1,
      file: legacyBlob,
      importedAt: 1,
    };

    const hydrated = hydratePersistedTrack(record);
    expect(hydrated).not.toBeNull();
    if (!hydrated) return;

    expect(hydrated.track.id).toBe("legacy-1");
    expect(hydrated.track.title).toBe("Legacy Track");
    expect(hydrated.track.audioUrl).toBeDefined();
    expect(hydrated.track.audioUrl?.startsWith("blob:mock-")).toBe(true);
  });

  it("returns null for corrupted records without audio data", () => {
    const record: PersistedTrackRecord = {
      id: "corrupted-1",
      title: "Broken",
      artist: "Artist",
      album: "Album",
      duration: 120,
      relativePath: "Album/broken.mp3",
      size: 0,
      lastModified: 1,
      importedAt: 1,
    };

    expect(hydratePersistedTrack(record)).toBeNull();
  });

  it("saves, loads and hydrates a persisted track across reloads", async () => {
    if (typeof indexedDB === "undefined") return;

    const file = namedFile("01 - Artist - First.mp3", "Album/01 - Artist - First.mp3", 1);
    const record: PersistedTrackRecord = {
      id: "local-Album/01 - Artist - First.mp3-1-1",
      title: "First",
      artist: "Artist",
      album: "Album",
      number: "01",
      year: "2024",
      duration: 240,
      relativePath: "Album/01 - Artist - First.mp3",
      size: file.size,
      lastModified: 1,
      fileData: await file.arrayBuffer(),
      fileName: file.name,
      fileType: file.type,
      importedAt: 1,
    };

    await savePersistedTracks([record]);

    const records = await loadPersistedTracks();
    expect(records).toHaveLength(1);
    expect(records[0].fileName).toBe(file.name);

    const hydrated = hydratePersistedTrack(records[0]);
    expect(hydrated).not.toBeNull();
    if (!hydrated) return;

    const { track, objectUrls } = hydrated;
    expect(track.id).toBe(record.id);
    expect(track.title).toBe("First");
    expect(track.audioUrl).toBe(`blob:mock-${file.name}`);
    revokeObjectUrls(objectUrls);
  });
});
