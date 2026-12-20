import { looseTrackKey, trackKey } from "../library/trackMapping";
import type { Track } from "../types/music";

type CoverTrack = Pick<Track, "title" | "artist" | "album">;

export interface LocalCoverIndex {
  exact: Map<string, string>;
  loose: Map<string, string>;
}

export function buildLocalCoverIndex(tracks: Track[]): LocalCoverIndex {
  const exact = new Map<string, string>();
  const loose = new Map<string, string>();

  for (const track of tracks) {
    if (!track.coverUrl) continue;
    const exactKey = trackKey(track);
    const looseKey = looseTrackKey(track);
    if (!exact.has(exactKey)) exact.set(exactKey, track.coverUrl);
    if (!loose.has(looseKey)) loose.set(looseKey, track.coverUrl);
  }

  return { exact, loose };
}

export function findLocalCover(index: LocalCoverIndex, track: CoverTrack): string | null {
  return index.exact.get(trackKey(track)) ?? index.loose.get(looseTrackKey(track)) ?? null;
}
