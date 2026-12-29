import type { Track } from "../types/music";

const AUDIO_EXTENSIONS = /\.(mp3|flac|wav|ogg|m4a|opus|aac|webm)$/i;
const METADATA_TIMEOUT_MS = 3000;

interface EmbeddedCover {
  data: Uint8Array;
  mime: string;
}

interface ParsedId3Metadata {
  title?: string;
  artist?: string;
  album?: string;
  cover?: EmbeddedCover;
}

function isAudioFile(file: File): boolean {
  return file.type.startsWith("audio/") || AUDIO_EXTENSIONS.test(file.name);
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, "");
}

function cleanFilenamePart(value: string): string {
  return value
    .replace(/[_-]+spotdown\.org$/i, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseTrackMetaFromFilename(file: File): { title: string; artist: string; album: string } {
  const relativeParts = (file.webkitRelativePath || file.name).split("/").filter(Boolean);
  const folderAlbum =
    relativeParts.length >= 2 ? cleanFilenamePart(relativeParts[relativeParts.length - 2]) : "";
  const album = folderAlbum || "Local";

  const cleaned = cleanFilenamePart(stripExtension(file.name)).replace(/^\d{1,3}[\s._-]+/, "");
  const separatorIdx = cleaned.indexOf(" - ");

  if (separatorIdx > 0) {
    return {
      artist: cleaned.slice(0, separatorIdx).trim() || "Unknown Artist",
      title: cleaned.slice(separatorIdx + 3).trim() || cleaned,
      album,
    };
  }

  return {
    artist: "Unknown Artist",
    title: cleaned || file.name,
    album,
  };
}

function decodeSynchsafe(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readCString(
  bytes: Uint8Array,
  start: number,
  maxEnd: number,
): { value: string; next: number } {
  let i = start;
  while (i < maxEnd && bytes[i] !== 0) i++;
  const value = new TextDecoder("latin1").decode(bytes.subarray(start, i));
  return { value, next: Math.min(i + 1, maxEnd) };
}

function decodeId3TextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  const encoding = bytes[0];
  const body = bytes.subarray(1);

  try {
    if (encoding === 0) {
      return new TextDecoder("latin1").decode(body).replace(/\0+$/g, "").trim();
    }
    if (encoding === 3) {
      return new TextDecoder("utf-8").decode(body).replace(/\0+$/g, "").trim();
    }
    if (encoding === 1) {
      if (body.length >= 2 && body[0] === 0xfe && body[1] === 0xff) {
        return new TextDecoder("utf-16be").decode(body.subarray(2)).replace(/\0+$/g, "").trim();
      }
      return new TextDecoder("utf-16le").decode(body).replace(/\0+$/g, "").trim();
    }
    if (encoding === 2) {
      return new TextDecoder("utf-16be").decode(body).replace(/\0+$/g, "").trim();
    }
  } catch {
    return "";
  }
  return "";
}

function parseId3v2(bytes: Uint8Array): ParsedId3Metadata {
  if (bytes.length < 10) return {};
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return {}; // "ID3"

  const version = bytes[3];
  const flags = bytes[5];
  const tagSize = decodeSynchsafe(bytes, 6);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);

  let offset = 10;
  if (version === 3 && (flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
    offset += 4 + readUint32BE(bytes, offset);
  } else if (version === 4 && (flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
    offset += decodeSynchsafe(bytes, offset);
  }

  const parsed: ParsedId3Metadata = {};

  while (offset + 10 <= tagEnd) {
    const frameId = new TextDecoder("ascii").decode(bytes.subarray(offset, offset + 4));
    if (frameId === "\0\0\0\0") break;

    const frameSize =
      version === 4 ? decodeSynchsafe(bytes, offset + 4) : readUint32BE(bytes, offset + 4);
    const frameStart = offset + 10;
    const frameEnd = Math.min(tagEnd, frameStart + frameSize);
    if (frameSize <= 0 || frameEnd <= frameStart) break;

    const frameSlice = bytes.subarray(frameStart, frameEnd);

    if (frameId === "TIT2") {
      const value = decodeId3TextFrame(frameSlice);
      if (value) parsed.title = value;
    } else if (frameId === "TPE1") {
      const value = decodeId3TextFrame(frameSlice);
      if (value) parsed.artist = value;
    } else if (frameId === "TALB") {
      const value = decodeId3TextFrame(frameSlice);
      if (value) parsed.album = value;
    } else if (frameId === "APIC" && !parsed.cover) {
      const encoding = bytes[frameStart];
      let cursor = frameStart + 1;

      const mimeRes = readCString(bytes, cursor, frameEnd);
      cursor = mimeRes.next;
      if (cursor >= frameEnd) break;

      cursor += 1; // picture type
      if (encoding === 1 || encoding === 2) {
        while (cursor + 1 < frameEnd && !(bytes[cursor] === 0 && bytes[cursor + 1] === 0)) {
          cursor += 2;
        }
        cursor = Math.min(cursor + 2, frameEnd);
      } else {
        const descRes = readCString(bytes, cursor, frameEnd);
        cursor = descRes.next;
      }

      if (cursor < frameEnd) {
        parsed.cover = {
          data: bytes.slice(cursor, frameEnd),
          mime: mimeRes.value || "image/jpeg",
        };
      }
    }

    offset = frameEnd;
  }

  return parsed;
}

function parseFlacCover(bytes: Uint8Array): EmbeddedCover | null {
  if (bytes.length < 8) return null;
  if (bytes[0] !== 0x66 || bytes[1] !== 0x4c || bytes[2] !== 0x61 || bytes[3] !== 0x43) {
    return null; // "fLaC"
  }

  let offset = 4;
  while (offset + 4 <= bytes.length) {
    const header = bytes[offset];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const blockSize = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
    const start = offset + 4;
    const end = Math.min(bytes.length, start + blockSize);

    if (blockType === 6 && end - start > 32) {
      let p = start + 4;
      const mimeLen = readUint32BE(bytes, p);
      p += 4;
      const mime = new TextDecoder("ascii").decode(bytes.subarray(p, p + mimeLen)) || "image/jpeg";
      p += mimeLen;
      const descLen = readUint32BE(bytes, p);
      p += 4 + descLen + 16;
      const dataLen = readUint32BE(bytes, p);
      p += 4;
      if (p + dataLen <= end && dataLen > 0) {
        return { data: bytes.slice(p, p + dataLen), mime };
      }
    }

    if (isLast) break;
    offset = end;
  }

  return null;
}

function findBox(
  bytes: Uint8Array,
  start: number,
  end: number,
  type: string,
): [number, number] | null {
  let offset = start;
  while (offset + 8 <= end) {
    const size = readUint32BE(bytes, offset);
    const boxType = new TextDecoder("ascii").decode(bytes.subarray(offset + 4, offset + 8));
    if (size < 8) break;
    const boxEnd = Math.min(end, offset + size);
    if (boxType === type) return [offset + 8, boxEnd];
    offset = boxEnd;
  }
  return null;
}

function parseMp4Cover(bytes: Uint8Array): EmbeddedCover | null {
  const moov = findBox(bytes, 0, bytes.length, "moov");
  if (!moov) return null;
  const udta = findBox(bytes, moov[0], moov[1], "udta");
  if (!udta) return null;
  const meta = findBox(bytes, udta[0], udta[1], "meta");
  if (!meta) return null;
  const ilst = findBox(bytes, meta[0] + 4, meta[1], "ilst");
  if (!ilst) return null;
  const covr = findBox(bytes, ilst[0], ilst[1], "covr");
  if (!covr) return null;
  const dataBox = findBox(bytes, covr[0], covr[1], "data");
  if (!dataBox || dataBox[1] - dataBox[0] <= 8) return null;

  const typeIndicator = readUint32BE(bytes, dataBox[0]);
  const mime = typeIndicator === 14 ? "image/png" : "image/jpeg";
  return { data: bytes.slice(dataBox[0] + 8, dataBox[1]), mime };
}

function coverToBlob(cover: EmbeddedCover | null | undefined): Blob | null {
  if (!cover || cover.data.byteLength === 0) return null;
  const buffer = new ArrayBuffer(cover.data.byteLength);
  new Uint8Array(buffer).set(cover.data);
  return new Blob([buffer], { type: cover.mime });
}

async function extractFileMetadata(file: File): Promise<{
  title?: string;
  artist?: string;
  album?: string;
  coverBlob: Blob | null;
  coverUrl: string | null;
}> {
  try {
    const slice = file.slice(0, Math.min(file.size, 2 * 1024 * 1024));
    const bytes = new Uint8Array(await slice.arrayBuffer());

    const id3 = parseId3v2(bytes);
    const cover = id3.cover ?? parseFlacCover(bytes) ?? parseMp4Cover(bytes);
    const coverBlob = coverToBlob(cover);

    return {
      title: id3.title,
      artist: id3.artist,
      album: id3.album,
      coverBlob,
      coverUrl: coverBlob ? URL.createObjectURL(coverBlob) : null,
    };
  } catch {
    return { coverBlob: null, coverUrl: null };
  }
}

export function fallbackCoverDataUrl(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const hueA = hash % 360;
  const hueB = (hueA + 55) % 360;
  const initials =
    seed
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AU";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="hsl(${hueA},70%,24%)"/><stop offset="100%" stop-color="hsl(${hueB},75%,14%)"/></linearGradient></defs><rect width="500" height="500" fill="url(#g)"/><circle cx="250" cy="250" r="145" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2"/><text x="250" y="272" text-anchor="middle" fill="rgba(255,255,255,0.88)" font-family="monospace" font-size="78" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function readDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = "metadata";
    let settled = false;

    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("error", onError);
      audio.removeAttribute("src");
      audio.load();
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    };

    const onLoaded = () => finish(audio.duration);
    const onError = () => finish(0);
    const timer = window.setTimeout(() => finish(0), METADATA_TIMEOUT_MS);

    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("error", onError);
    audio.src = url;
  });
}

const METADATA_CONCURRENCY = 6;

interface ImportedLocalEntry {
  track: Track;
  file: File;
  coverBlob?: Blob;
}

export async function importLocalFolder(files: FileList): Promise<{
  tracks: Track[];
  objectUrls: string[];
  sourceFiles: File[];
  coverBlobs: Array<Blob | undefined>;
}> {
  const audioFiles = Array.from(files)
    .filter(isAudioFile)
    .sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name));

  const objectUrls: string[] = [];
  const entries: Array<ImportedLocalEntry | undefined> = new Array(audioFiles.length);
  const albumCoverCache = new Map<string, string>();
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < audioFiles.length) {
      const idx = nextIndex;
      nextIndex += 1;
      const file = audioFiles[idx];

      const audioUrl = URL.createObjectURL(file);
      objectUrls.push(audioUrl);

      const fileMeta = parseTrackMetaFromFilename(file);
      const tagMeta = await extractFileMetadata(file);
      const duration = await readDuration(audioUrl);
      const sourceKey = file.webkitRelativePath || file.name;

      const title = tagMeta.title || fileMeta.title;
      const artist = tagMeta.artist || fileMeta.artist;
      const album = tagMeta.album || fileMeta.album;

      let coverUrl = tagMeta.coverUrl;
      if (coverUrl) {
        objectUrls.push(coverUrl);
        if (!albumCoverCache.has(album)) {
          albumCoverCache.set(album, coverUrl);
        }
      } else {
        coverUrl = albumCoverCache.get(album) ?? fallbackCoverDataUrl(album || artist);
      }

      entries[idx] = {
        track: {
          id: `local-${sourceKey}-${file.size}-${file.lastModified}`,
          number: String(idx + 1).padStart(2, "0"),
          title,
          artist,
          album,
          year: String(new Date(file.lastModified).getFullYear()),
          duration,
          coverUrl,
          audioUrl,
        },
        file,
        coverBlob: tagMeta.coverBlob ?? undefined,
      };
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(METADATA_CONCURRENCY, audioFiles.length) }, () => worker()),
  );

  const tracks: Track[] = [];
  const sourceFiles: File[] = [];
  const coverBlobs: Array<Blob | undefined> = [];

  entries.forEach((entry) => {
    if (!entry) return;
    tracks.push(entry.track);
    sourceFiles.push(entry.file);
    coverBlobs.push(entry.coverBlob);
  });

  return { tracks, objectUrls, sourceFiles, coverBlobs };
}

export function revokeLocalUrls(urls: string[]): void {
  for (const url of urls) {
    URL.revokeObjectURL(url);
  }
}
