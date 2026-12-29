export interface ListenBrainzToken {
  id: number;
  label: string;
  token_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

export interface CreatedListenBrainzToken extends ListenBrainzToken {
  token: string;
}

export interface ListenBrainzTokenList {
  items: ListenBrainzToken[];
}

export interface LastFmConnection {
  lastfm_username: string;
  newest_played_at: string | null;
  oldest_played_at: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LastFmStatus {
  configured: boolean;
  connection: LastFmConnection | null;
  imported_scrobbles: number;
}

export interface LastFmImportSummary {
  fetched: number;
  imported: number;
  duplicates: number;
  skipped: number;
  next_before?: string | null;
}

export interface SpotifyImportSummary {
  fetched: number;
  imported: number;
  duplicates: number;
  skipped: number;
}
