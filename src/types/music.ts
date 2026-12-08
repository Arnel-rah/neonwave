export interface Track {
  id: string;
  number: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  duration: number; // en secondes
  coverUrl: string;
}

export type NavSection =
  | "HOME"
  | "EXPLORE"
  | "FAVORITES"
  | "RECENT"
  | "PLAYLISTS";

export interface Playlist {
  id: string;
  name: string;
  trackCount: number;
  coverUrl: string;
}