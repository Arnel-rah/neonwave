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

export interface ProfileCard {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_public: boolean;
}

export interface FriendsData {
  friends: ProfileCard[];
  suggestions: ProfileCard[];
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

export interface TopArtist {
  artist: string;
  plays: number;
  minutes: number;
}

export interface TopTrack {
  title: string;
  artist: string;
  plays: number;
}

export interface TopAlbum {
  album: string;
  artist: string;
  plays: number;
  minutes: number;
}

export interface HourCount {
  hour: number;
  scrobbles: number;
}

export interface DailyActivity {
  date: string;
  scrobbles: number;
  minutes: number;
}

export interface Stats {
  period: Period;
  scrobbles: number;
  minutes: number;
  top_artists: TopArtist[];
  top_tracks: TopTrack[];
  top_albums: TopAlbum[];
  hours: HourCount[];
}

export interface Activity {
  days: DailyActivity[];
}

export interface Wrapped {
  year: number;
  scrobbles: number;
  minutes: number;
  unique_artists: number;
  unique_tracks: number;
  unique_albums: number;
  active_days: number;
  top_artists: TopArtist[];
  top_tracks: TopTrack[];
  top_albums: TopAlbum[];
  busiest_day: DailyActivity | null;
  top_hour: HourCount | null;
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
