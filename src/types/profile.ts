export interface Profile {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_public: boolean;
  followers: number;
  following: number;
  is_following: boolean;
  is_me: boolean;
}

export interface RecentItem {
  id: number;
  played_at: string;
  listened_s: number;
  title: string;
  artist: string;
  album: string;
  duration_s: number;
  cover_url: string | null;
}

export interface FeedItem extends RecentItem {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

export type Period = "week" | "month" | "year" | "all";

export interface Stats {
  period: Period;
  scrobbles: number;
  minutes: number;
  top_artists: { artist: string; plays: number; minutes: number }[];
  top_tracks: { title: string; artist: string; plays: number }[];
}

export interface NowPlaying {
  title: string;
  artist: string;
  album: string;
  duration_s: number;
  cover_url: string | null;
  started_at: string;
  expires_at: string;
}
