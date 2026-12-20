export interface ApiTrackFields {
  number: string;
  title: string;
  artist: string;
  subtitle: string | null;
  album: string;
  year: number | null;
  duration_s: number;
  cover_url: string | null;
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

export interface PlaylistDetail extends PlaylistSummary {
  tracks: PlaylistTrackItem[];
}
