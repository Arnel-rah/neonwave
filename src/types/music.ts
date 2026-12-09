export interface Track {
  id: string;
  number: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  duration: number; // en secondes
  coverUrl: string;
  subtitle?: string;
}

export type NavSection =
  | "HOME"
  | "BROWSE"
  | "PLAYLISTS"
  | "LIVE"
  | "FRIENDS"
  | "RECENT"
  | "SAVED"
  | "ALBUM"
  | "ARTISTS";

export type FeedTab = "TRENDS" | "CHARTS" | "NEWS";