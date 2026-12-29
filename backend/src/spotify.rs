use chrono::{DateTime, Duration, NaiveDateTime, Utc};
use serde::Deserialize;
use thiserror::Error;

use crate::domain::interop;

const MIN_PLAYED_MS: i64 = 30_000;
const MAX_LISTENED_S: i64 = 36_000;
const MAX_TEXT_CHARS: usize = 200;
const MAX_IMPORT_ENTRIES: usize = 100_000;

#[derive(Debug, Error, PartialEq, Eq)]
pub enum SpotifyImportError {
    #[error("invalid Spotify export JSON")]
    InvalidJson,
    #[error("Spotify export contains more than {max} entries")]
    TooManyEntries { max: usize },
}

#[derive(Debug)]
pub struct SpotifyListen {
    pub artist: String,
    pub title: String,
    pub album: String,
    pub played_at: DateTime<Utc>,
    pub listened_s: i32,
    pub external_id: String,
}

#[derive(Debug)]
pub struct ParsedSpotifyHistory {
    pub fetched: usize,
    pub skipped: usize,
    pub listens: Vec<SpotifyListen>,
}

#[derive(Debug, Deserialize)]
struct SpotifyStreamEntry {
    #[serde(default)]
    ts: Option<String>,
    #[serde(default, rename = "endTime")]
    end_time: Option<String>,
    #[serde(default, rename = "ms_played", alias = "msPlayed")]
    ms_played: Option<i64>,
    #[serde(default, rename = "master_metadata_track_name", alias = "trackName")]
    track_name: Option<String>,
    #[serde(
        default,
        rename = "master_metadata_album_artist_name",
        alias = "artistName"
    )]
    artist_name: Option<String>,
    #[serde(
        default,
        rename = "master_metadata_album_album_name",
        alias = "albumName"
    )]
    album_name: Option<String>,
}

pub fn parse_history(
    bytes: &[u8],
    now: DateTime<Utc>,
) -> Result<ParsedSpotifyHistory, SpotifyImportError> {
    let entries: Vec<SpotifyStreamEntry> =
        serde_json::from_slice(bytes).map_err(|_| SpotifyImportError::InvalidJson)?;
    if entries.len() > MAX_IMPORT_ENTRIES {
        return Err(SpotifyImportError::TooManyEntries {
            max: MAX_IMPORT_ENTRIES,
        });
    }

    let fetched = entries.len();
    let mut skipped = 0;
    let mut listens = Vec::new();
    let latest_allowed = now + Duration::minutes(5);

    for entry in entries {
        let Some(artist) = clean_text(entry.artist_name.as_deref()) else {
            skipped += 1;
            continue;
        };
        let title = match clean_text(entry.track_name.as_deref()) {
            Some(title) => title,
            None => {
                skipped += 1;
                continue;
            }
        };
        let Some(played_at) = parse_played_at(entry.ts.as_deref(), entry.end_time.as_deref())
        else {
            skipped += 1;
            continue;
        };
        if played_at > latest_allowed {
            skipped += 1;
            continue;
        }
        let Some(ms_played) = entry.ms_played.filter(|value| *value >= MIN_PLAYED_MS) else {
            skipped += 1;
            continue;
        };
        let listened_s = (ms_played / 1_000).min(MAX_LISTENED_S) as i32;
        if listened_s < 30 {
            skipped += 1;
            continue;
        }
        let album = entry
            .album_name
            .as_deref()
            .map(str::trim)
            .unwrap_or_default()
            .to_owned();
        let external_id = interop::external_id(played_at, &artist, &title);
        listens.push(SpotifyListen {
            artist,
            title,
            album,
            played_at,
            listened_s,
            external_id,
        });
    }

    Ok(ParsedSpotifyHistory {
        fetched,
        skipped,
        listens,
    })
}

fn clean_text(raw: Option<&str>) -> Option<String> {
    let value = raw?.trim();
    if value.is_empty() || value.chars().count() > MAX_TEXT_CHARS {
        return None;
    }
    Some(value.to_owned())
}

fn parse_played_at(ts: Option<&str>, end_time: Option<&str>) -> Option<DateTime<Utc>> {
    if let Some(ts) = ts.map(str::trim).filter(|value| !value.is_empty())
        && let Ok(parsed) = DateTime::parse_from_rfc3339(ts)
    {
        return Some(parsed.with_timezone(&Utc));
    }
    let end_time = end_time.map(str::trim).filter(|value| !value.is_empty())?;
    for format in ["%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S"] {
        if let Ok(naive) = NaiveDateTime::parse_from_str(end_time, format) {
            return Some(naive.and_utc());
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use chrono::{TimeZone, Utc};

    use super::*;

    fn now() -> DateTime<Utc> {
        Utc.with_ymd_and_hms(2025, 1, 1, 0, 0, 0).unwrap()
    }

    #[test]
    fn parses_extended_and_legacy_exports_and_skips_invalid_entries() {
        let body = serde_json::json!([
            {
                "ts": "2024-12-31T20:00:00Z",
                "ms_played": 180000,
                "master_metadata_track_name": " New Song ",
                "master_metadata_album_artist_name": "New Artist",
                "master_metadata_album_album_name": "New Album"
            },
            {
                "ts": "2024-12-31T20:00:00Z",
                "ms_played": 180000,
                "master_metadata_track_name": "New Song",
                "master_metadata_album_artist_name": "New Artist"
            },
            {
                "endTime": "2024-12-30 12:34",
                "artistName": "Old Artist",
                "trackName": "Old Song",
                "msPlayed": 210000
            },
            { "ts": "2024-12-31T20:00:00Z", "ms_played": 15000, "master_metadata_track_name": "Skip", "master_metadata_album_artist_name": "Artist" },
            { "ts": "2024-12-31T20:00:00Z", "ms_played": 180000, "episode_name": "Podcast" },
            { "ts": "not-a-date", "ms_played": 180000, "master_metadata_track_name": "Bad Date", "master_metadata_album_artist_name": "Artist" },
            { "ts": "2025-01-02T00:00:00Z", "ms_played": 180000, "master_metadata_track_name": "Future", "master_metadata_album_artist_name": "Artist" }
        ]);

        let parsed = parse_history(body.to_string().as_bytes(), now()).unwrap();
        assert_eq!(parsed.fetched, 7);
        assert_eq!(parsed.skipped, 4);
        assert_eq!(parsed.listens.len(), 3);
        assert_eq!(parsed.listens[0].artist, "New Artist");
        assert_eq!(parsed.listens[0].title, "New Song");
        assert_eq!(parsed.listens[0].album, "New Album");
        assert_eq!(parsed.listens[0].listened_s, 180);
        assert_eq!(parsed.listens[1].album, "");
        assert_eq!(parsed.listens[2].artist, "Old Artist");
        assert_eq!(parsed.listens[2].title, "Old Song");
        assert_eq!(parsed.listens[2].listened_s, 210);
        assert_eq!(
            parsed.listens[2].played_at,
            Utc.with_ymd_and_hms(2024, 12, 30, 12, 34, 0).unwrap()
        );
        assert_eq!(parsed.listens[0].external_id, parsed.listens[1].external_id);
    }

    #[test]
    fn rejects_non_array_exports() {
        assert_eq!(
            parse_history(br#"{"items": []}"#, now()).unwrap_err(),
            SpotifyImportError::InvalidJson
        );
    }
}
