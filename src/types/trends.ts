export type TrendPeriod = "week" | "month" | "year" | "all";

export interface TrendArtist {
  artist: string;
  plays: number;
  listeners: number;
  minutes: number;
}

export interface TrendAlbum {
  album: string;
  artist: string;
  plays: number;
  listeners: number;
  minutes: number;
  cover_url: string | null;
}

export interface TrendTrack {
  title: string;
  artist: string;
  album: string;
  plays: number;
  listeners: number;
  cover_url: string | null;
}

export interface PublicTrends {
  period: TrendPeriod;
  scrobbles: number;
  listeners: number;
  artists: number;
  albums: number;
  top_artists: TrendArtist[];
  top_albums: TrendAlbum[];
  top_tracks: TrendTrack[];
}
