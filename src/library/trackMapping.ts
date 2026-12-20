import type { ApiTrackFields, FavoriteItem, PlaylistTrackItem } from "../types/library";
import type { Track } from "../types/music";
import { fallbackCoverDataUrl } from "../utils/localLibrary";

export function trackKey(track: Pick<Track, "title" | "artist" | "album">): string {
  return [track.title, track.artist, track.album ?? ""]
    .map((part) => part.trim().toLowerCase())
    .join("\u0000");
}

export function looseTrackKey(track: Pick<Track, "title" | "artist">): string {
  return `${track.title.trim().toLowerCase()}\u0000${track.artist.trim().toLowerCase()}`;
}

export function apiTrackToTrack(source: ApiTrackFields, serverId: number): Track {
  return {
    id: `remote-${serverId}`,
    number: source.number ?? "",
    title: source.title,
    artist: source.artist,
    subtitle: source.subtitle ?? undefined,
    album: source.album ?? "",
    year: source.year == null ? "" : String(source.year),
    duration: source.duration_s,
    coverUrl:
      source.cover_url ?? fallbackCoverDataUrl(`${source.artist} ${source.album || source.title}`),
  };
}

export function favoriteItemToTrack(item: FavoriteItem): Track {
  return apiTrackToTrack(item, item.track_id);
}

export function playlistTrackToTrack(item: PlaylistTrackItem): Track {
  return apiTrackToTrack(item, item.id);
}

export function resolvePlayableTrack(track: Track, catalog: Track[]): Track {
  const exactKey = trackKey(track);
  const looseKey = looseTrackKey(track);
  let best: Track | null = null;

  for (const candidate of catalog) {
    const isExact = trackKey(candidate) === exactKey;
    const isLoose = !isExact && looseTrackKey(candidate) === looseKey;
    if (!isExact && !isLoose) continue;

    if (best === null) {
      best = candidate;
      continue;
    }

    const score = (item: Track, exact: boolean) => (item.audioUrl ? 2 : 0) + (exact ? 1 : 0);
    if (score(candidate, isExact) > score(best, trackKey(best) === exactKey)) {
      best = candidate;
    }
  }

  return best ?? track;
}
