import type { ApiTrackFields, FavoriteItem, PlaylistTrackItem } from "../types/library";
import type { Track } from "../types/music";
import { fallbackCoverDataUrl } from "../utils/localLibrary";
import { isYoutubeVideoId, youtubeAudioPath } from "./youtube";

export function trackKey(track: Pick<Track, "title" | "artist" | "album">): string {
  return [track.title, track.artist, track.album ?? ""]
    .map((part) => part.trim().toLowerCase())
    .join("\u0000");
}

export function looseTrackKey(track: Pick<Track, "title" | "artist">): string {
  return `${track.title.trim().toLowerCase()}\u0000${track.artist.trim().toLowerCase()}`;
}

export function apiTrackToTrack(source: ApiTrackFields, serverId: number): Track {
  const coverUrl =
    source.cover_url ?? fallbackCoverDataUrl(`${source.artist} ${source.album || source.title}`);

  if (source.source === "youtube" && isYoutubeVideoId(source.external_id)) {
    return {
      id: `youtube-${source.external_id}`,
      number: source.number ?? "",
      title: source.title,
      artist: source.artist,
      subtitle: source.subtitle ?? undefined,
      album: source.album ?? "",
      year: source.year == null ? "" : String(source.year),
      duration: source.duration_s,
      coverUrl,
      audioUrl: youtubeAudioPath(source.external_id),
      source: "youtube",
      externalId: source.external_id,
    };
  }

  return {
    id: `remote-${serverId}`,
    number: source.number ?? "",
    title: source.title,
    artist: source.artist,
    subtitle: source.subtitle ?? undefined,
    album: source.album ?? "",
    year: source.year == null ? "" : String(source.year),
    duration: source.duration_s,
    coverUrl,
    source: "catalog",
  };
}

export interface TrackIdentity {
  title: string;
  artist: string;
  album?: string | null;
  source?: string | null;
  externalId?: string | null;
  external_id?: string | null;
}

export function tracksMatch(a: TrackIdentity, b: TrackIdentity): boolean {
  const aYoutube = a.source === "youtube";
  const bYoutube = b.source === "youtube";
  if (aYoutube || bYoutube) {
    const aId = a.externalId ?? a.external_id ?? "";
    const bId = b.externalId ?? b.external_id ?? "";
    return aYoutube && bYoutube && Boolean(aId) && aId === bId;
  }
  return (
    trackKey({ title: a.title, artist: a.artist, album: a.album ?? "" }) ===
    trackKey({ title: b.title, artist: b.artist, album: b.album ?? "" })
  );
}

export function favoriteItemToTrack(item: FavoriteItem): Track {
  return apiTrackToTrack(item, item.track_id);
}

export function playlistTrackToTrack(item: PlaylistTrackItem): Track {
  return apiTrackToTrack(item, item.id);
}

export function resolvePlayableTrack(track: Track, catalog: Track[]): Track {
  if (track.source === "youtube") return track;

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
