import type { Track } from "../types/music";
import { looseTrackKey } from "./trackMapping";

export interface M3uEntry {
  path: string;
  title?: string;
  artist?: string;
  duration?: number;
}

function sanitizeDisplay(value: string): string {
  return value.replace(/\r?\n/g, " ").trim();
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function basename(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] ?? path;
}

function parsePathMeta(path: string): { title: string; artist?: string } {
  const name = safeDecode(basename(path))
    .replace(/\.[^.]+$/, "")
    .replace(/^\d{1,3}[\s._-]+/, "")
    .trim();
  const separator = name.indexOf(" - ");
  if (separator > 0) {
    return {
      artist: name.slice(0, separator).trim() || undefined,
      title: name.slice(separator + 3).trim() || name,
    };
  }
  return { title: name };
}

export function formatM3u(tracks: Track[]): string {
  const lines = ["#EXTM3U"];

  for (const track of tracks) {
    const duration =
      Number.isFinite(track.duration) && track.duration > 0 ? Math.round(track.duration) : -1;
    const label = sanitizeDisplay(track.artist ? `${track.artist} - ${track.title}` : track.title);
    lines.push(`#EXTINF:${duration},${label}`);

    if (track.audioUrl && /^https?:\/\//i.test(track.audioUrl)) {
      lines.push(track.audioUrl);
    } else {
      lines.push(sanitizeDisplay(`${track.artist} - ${track.title}.mp3`));
    }
  }

  return `${lines.join("\n")}\n`;
}

export function parseM3u(text: string): M3uEntry[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const entries: M3uEntry[] = [];
  let pending: Omit<M3uEntry, "path"> | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("#")) {
      if (line.startsWith("#EXTINF:")) {
        const body = line.slice("#EXTINF:".length);
        const comma = body.indexOf(",");
        const durationRaw = (comma >= 0 ? body.slice(0, comma) : body).trim();
        const duration = Number.parseInt(durationRaw, 10);
        const display = comma >= 0 ? body.slice(comma + 1).trim() : "";
        const separator = display.indexOf(" - ");

        if (separator > 0) {
          pending = {
            duration: Number.isFinite(duration) && duration > 0 ? duration : undefined,
            artist: display.slice(0, separator).trim() || undefined,
            title: display.slice(separator + 3).trim() || undefined,
          };
        } else {
          pending = {
            duration: Number.isFinite(duration) && duration > 0 ? duration : undefined,
            title: display || undefined,
          };
        }
      }
      continue;
    }

    entries.push({ path: line, ...(pending ?? {}) });
    pending = null;
  }

  return entries;
}

export function matchM3uToTracks(entries: M3uEntry[], candidates: Track[]): Track[] {
  const byLoose = new Map<string, Track>();
  const byTitle = new Map<string, Track[]>();

  for (const candidate of candidates) {
    const loose = looseTrackKey(candidate);
    if (!byLoose.has(loose)) byLoose.set(loose, candidate);
    const title = candidate.title.trim().toLowerCase();
    const bucket = byTitle.get(title);
    if (bucket) bucket.push(candidate);
    else byTitle.set(title, [candidate]);
  }

  const findUniqueByTitle = (title: string): Track | undefined => {
    const matches = byTitle.get(title.trim().toLowerCase());
    return matches && matches.length === 1 ? matches[0] : undefined;
  };

  const seen = new Set<string>();
  const matched: Track[] = [];

  for (const entry of entries) {
    let track: Track | undefined;

    if (entry.title && entry.artist) {
      track = byLoose.get(looseTrackKey({ title: entry.title, artist: entry.artist }));
    } else if (entry.title) {
      track = findUniqueByTitle(entry.title);
    }

    if (!track) {
      const fromPath = parsePathMeta(entry.path);
      track = fromPath.artist
        ? byLoose.get(looseTrackKey({ title: fromPath.title, artist: fromPath.artist }))
        : findUniqueByTitle(fromPath.title);
    }

    if (track && !seen.has(track.id)) {
      seen.add(track.id);
      matched.push(track);
    }
  }

  return matched;
}

function slugifyFilename(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "playlist";
}

export function downloadM3u(filename: string, content: string): void {
  const blob = new Blob([content], { type: "audio/x-mpegurl;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const base = slugifyFilename(filename.replace(/\.m3u8?$/i, ""));
  anchor.href = url;
  anchor.download = `${base}.m3u`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
