import type { TrackSource } from "./music";

export interface ApiTrackFields {
  number: string;
  title: string;
  artist: string;
  subtitle: string | null;
  album: string;
  year: number | null;
  duration_s: number;
  cover_url: string | null;
  source?: TrackSource;
  external_id?: string | null;
}

export interface FavoriteItem extends ApiTrackFields {
  track_id: number;
  favorited_at: string;
}

export interface PlaylistSummary {
  id: number;
  name: string;
  description: string;
  is_public: boolean;
  track_count: number;
  cover_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlaylistTrackItem extends ApiTrackFields {
  id: number;
  position: number;
  added_at: string;
}

export interface PlaylistOwner {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface PlaylistDetail extends PlaylistSummary {
  owner: PlaylistOwner;
  tracks: PlaylistTrackItem[];
}

export interface PublicPlaylist extends PlaylistSummary {
  owner_username: string;
  owner_display_name: string | null;
  owner_avatar_url: string | null;
}
