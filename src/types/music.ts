export type NavSection =
  "HOME" | "BROWSE" | "PLAYLISTS" | "LIVE" | "FRIENDS" | "RECENT" | "SAVED" | "ALBUM" | "ARTISTS";

export type RepeatMode = "OFF" | "ALL" | "ONE";

export type TrackSource = "catalog" | "youtube";

export interface Track {
  id: string;
  number: string;
  title: string;
  artist: string;
  subtitle?: string;
  album: string;
  year: string;
  duration: number;
  coverUrl: string;
  audioUrl?: string;
  source?: TrackSource;
  externalId?: string;
}
