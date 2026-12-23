import type { Track } from "../types/music";
import { fallbackCoverDataUrl } from "./localLibrary";

const DB_NAME = "auralis-library-db";
const DB_VERSION = 1;
const STORE_TRACKS = "tracks";

export interface PersistedTrackRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  subtitle?: string;
  number?: string;
  year?: string;
  duration: number;
  relativePath: string;
  size: number;
  lastModified: number;
  fileData?: ArrayBuffer;
  fileName?: string;
  fileType?: string;
  file?: Blob;
  coverBlob?: Blob;
  importedAt: number;
}

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openLibraryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error("IndexedDB is not available in this environment."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        const store = db.createObjectStore(STORE_TRACKS, { keyPath: "id" });
        store.createIndex("importedAt", "importedAt", { unique: false });
        store.createIndex("relativePath", "relativePath", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openLibraryDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_TRACKS, mode);
        const store = tx.objectStore(STORE_TRACKS);
        const req = executor(store);

        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed."));
        tx.oncomplete = () => {
          db.close();
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction aborted."));
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction failed."));
        };
      }),
  );
}

export async function savePersistedTracks(records: PersistedTrackRecord[]): Promise<void> {
  const db = await openLibraryDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, "readwrite");
    const store = tx.objectStore(STORE_TRACKS);

    store.clear();
    for (const record of records) {
      store.put(record);
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to save tracks in IndexedDB (aborted)."));
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to save tracks in IndexedDB."));
    };
  });
}

export async function loadPersistedTracks(): Promise<PersistedTrackRecord[]> {
  if (!isIndexedDbAvailable()) return [];

  const rows = await runTransaction<PersistedTrackRecord[]>("readonly", (store) => store.getAll());
  return [...rows].sort((a, b) => a.importedAt - b.importedAt);
}

export async function clearPersistedTracks(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  await runTransaction("readwrite", (store) => store.clear());
}

export function hydratePersistedTrack(
  record: PersistedTrackRecord,
  index = 0,
): {
  track: Track;
  objectUrls: string[];
} | null {
  const objectUrls: string[] = [];
  let audioUrl: string;

  if (record.fileData instanceof ArrayBuffer && record.fileData.byteLength > 0) {
    const fileName = record.fileName || record.title || "track.mp3";
    const fileType = record.fileType || "audio/mpeg";
    const file = new File([record.fileData], fileName, {
      type: fileType,
      lastModified: record.lastModified,
    });
    audioUrl = URL.createObjectURL(file);
    objectUrls.push(audioUrl);
  } else if (record.file instanceof Blob && record.file.size > 0) {
    audioUrl = URL.createObjectURL(record.file);
    objectUrls.push(audioUrl);
  } else {
    return null;
  }

  let coverUrl: string;
  if (record.coverBlob instanceof Blob && record.coverBlob.size > 0) {
    coverUrl = URL.createObjectURL(record.coverBlob);
    objectUrls.push(coverUrl);
  } else {
    coverUrl = fallbackCoverDataUrl(`${record.artist} ${record.album || record.title}`);
  }

  return {
    track: {
      id: record.id,
      title: record.title,
      artist: record.artist,
      album: record.album,
      subtitle: record.subtitle,
      number: record.number || String(index + 1).padStart(2, "0"),
      year: record.year ?? "",
      duration: record.duration,
      coverUrl,
      audioUrl,
    },
    objectUrls,
  };
}

export function hydratePersistedTracks(records: PersistedTrackRecord[]): {
  tracks: Track[];
  objectUrls: string[];
  skippedIds: string[];
} {
  const tracks: Track[] = [];
  const objectUrls: string[] = [];
  const skippedIds: string[] = [];

  records.forEach((record, index) => {
    const hydrated = hydratePersistedTrack(record, index);
    if (!hydrated) {
      skippedIds.push(record.id);
      return;
    }
    tracks.push(hydrated.track);
    objectUrls.push(...hydrated.objectUrls);
  });

  return { tracks, objectUrls, skippedIds };
}

export function revokeObjectUrls(urls: string[]): void {
  for (const url of urls) {
    if (url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  }
}
