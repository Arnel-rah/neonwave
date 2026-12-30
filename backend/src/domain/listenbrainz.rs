use chrono::{DateTime, Duration, Utc};
use serde::Deserialize;

use crate::domain::{interop, scrobble, track::TrackInput};

pub const MAX_LISTENS: usize = 1000;
const MIN_LISTENED_AT: i64 = 1_033_430_400;
const FUTURE_TOLERANCE_MINUTES: i64 = 5;

type ParseResult<T> = Result<T, &'static str>;

#[derive(Debug, Deserialize)]
pub struct SubmitListensBody {
    pub listen_type: String,
    pub payload: Vec<ListenPayload>,
}

#[derive(Debug, Deserialize)]
pub struct ListenPayload {
    #[serde(default)]
    pub listened_at: Option<i64>,
    pub track_metadata: TrackMetadata,
}

#[derive(Debug, Deserialize)]
pub struct TrackMetadata {
    pub artist_name: String,
    pub track_name: String,
    #[serde(default)]
    pub release_name: Option<String>,
    #[serde(default)]
    pub additional_info: Option<AdditionalInfo>,
}

#[derive(Debug, Default, Deserialize)]
pub struct AdditionalInfo {
    #[serde(default)]
    duration_ms: Option<i64>,
    #[serde(default)]
    duration: Option<i64>,
    #[serde(default)]
    duration_played_ms: Option<i64>,
    #[serde(default)]
    duration_played: Option<i64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ListenType {
    Single,
    Import,
    PlayingNow,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PreparedScrobble {
    pub track: TrackInput,
    pub played_at: DateTime<Utc>,
    pub listened_s: i32,
    pub external_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PreparedPlayingNow {
    pub track: TrackInput,
}

pub fn parse_listen_type(raw: &str, payload_len: usize) -> ParseResult<ListenType> {
    match raw {
        "single" => {
            if payload_len == 1 {
                Ok(ListenType::Single)
            } else {
                Err("single submissions must contain exactly one listen")
            }
        }
        "playing_now" => {
            if payload_len == 1 {
                Ok(ListenType::PlayingNow)
            } else {
                Err("playing_now submissions must contain exactly one listen")
            }
        }
        "import" => {
            if (1..=MAX_LISTENS).contains(&payload_len) {
                Ok(ListenType::Import)
            } else {
                Err("import submissions must contain between 1 and 1000 listens")
            }
        }
        _ => Err("listen_type must be single, import, or playing_now"),
    }
}

pub fn parse_scrobble(
    listen: &ListenPayload,
    now: DateTime<Utc>,
) -> ParseResult<Option<PreparedScrobble>> {
    let listened_at = listen
        .listened_at
        .ok_or("listened_at is required for scrobbles")?;
    if listened_at < MIN_LISTENED_AT {
        return Err("listened_at is too old");
    }
    let played_at =
        DateTime::from_timestamp(listened_at, 0).ok_or("listened_at is not a valid timestamp")?;
    if played_at > now + Duration::minutes(FUTURE_TOLERANCE_MINUTES) {
        return Err("listened_at cannot be in the future");
    }

    let metadata = parse_metadata(&listen.track_metadata)?;
    let Some(duration_s) = metadata.duration_s else {
        return Ok(None);
    };
    let listened_s = metadata.listened_s.unwrap_or(duration_s);
    if scrobble::validate(duration_s, listened_s).is_err() {
        return Ok(None);
    }
    let Some(track) = metadata.track else {
        return Ok(None);
    };
    let external_id = interop::external_id(played_at, &track.artist, &track.title);
    Ok(Some(PreparedScrobble {
        track,
        played_at,
        listened_s,
        external_id,
    }))
}

pub fn parse_playing_now(listen: &ListenPayload) -> ParseResult<Option<PreparedPlayingNow>> {
    let metadata = parse_metadata(&listen.track_metadata)?;
    if metadata.duration_s.is_none() {
        return Ok(None);
    }
    let Some(track) = metadata.track else {
        return Ok(None);
    };
    Ok(Some(PreparedPlayingNow { track }))
}

struct ParsedMetadata {
    track: Option<TrackInput>,
    duration_s: Option<i32>,
    listened_s: Option<i32>,
}

fn parse_metadata(metadata: &TrackMetadata) -> ParseResult<ParsedMetadata> {
    if metadata.artist_name.trim().is_empty() || metadata.track_name.trim().is_empty() {
        return Err("artist_name and track_name are required");
    }

    let additional = metadata.additional_info.as_ref();
    let duration_ms = additional.and_then(|info| info.duration_ms);
    let duration = additional.and_then(|info| info.duration);
    if duration_ms.is_some() && duration.is_some() {
        return Err("track metadata cannot contain both duration and duration_ms");
    }
    let listened_ms = additional.and_then(|info| info.duration_played_ms);
    let listened = additional.and_then(|info| info.duration_played);
    if listened_ms.is_some() && listened.is_some() {
        return Err("track metadata cannot contain both duration_played and duration_played_ms");
    }

    let duration_s = match duration_ms {
        Some(ms) => milliseconds_to_seconds(ms),
        None => duration.and_then(positive_i32),
    };
    let listened_s = match listened_ms {
        Some(ms) => milliseconds_to_seconds(ms).or(Some(0)),
        None => listened.map(|seconds| positive_i32(seconds).unwrap_or(0)),
    };

    let track = match duration_s {
        Some(duration_s) => TrackInput {
            number: String::new(),
            title: metadata.track_name.clone(),
            artist: metadata.artist_name.clone(),
            subtitle: None,
            album: metadata.release_name.clone().unwrap_or_default(),
            year: None,
            duration_s,
            cover_url: None,
            source: crate::domain::track::TrackSource::Catalog,
            external_id: None,
        }
        .normalized()
        .ok(),
        None => None,
    };

    Ok(ParsedMetadata {
        track,
        duration_s,
        listened_s,
    })
}

fn milliseconds_to_seconds(ms: i64) -> Option<i32> {
    if ms <= 0 {
        return None;
    }
    i32::try_from(ms.saturating_add(999) / 1000).ok()
}

fn positive_i32(value: i64) -> Option<i32> {
    if value <= 0 {
        return None;
    }
    i32::try_from(value).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn now() -> DateTime<Utc> {
        DateTime::from_timestamp(1_800_000_000, 0).unwrap()
    }

    fn payload(listened_at: i64, additional_info: serde_json::Value) -> ListenPayload {
        serde_json::from_value(json!({
            "listened_at": listened_at,
            "track_metadata": {
                "artist_name": "Radiohead",
                "track_name": "Karma Police",
                "release_name": "OK Computer",
                "additional_info": additional_info
            }
        }))
        .unwrap()
    }

    #[test]
    fn validates_submission_envelope() {
        assert_eq!(parse_listen_type("single", 1), Ok(ListenType::Single));
        assert_eq!(parse_listen_type("import", 1000), Ok(ListenType::Import));
        assert_eq!(
            parse_listen_type("playing_now", 1),
            Ok(ListenType::PlayingNow)
        );
        assert!(parse_listen_type("single", 2).is_err());
        assert!(parse_listen_type("import", 0).is_err());
        assert!(parse_listen_type("import", 1001).is_err());
        assert!(parse_listen_type("unknown", 1).is_err());
    }

    #[test]
    fn derives_full_listen_from_duration_ms_and_builds_external_id() {
        let parsed = parse_scrobble(
            &payload(
                1_700_000_000,
                json!({ "duration_ms": 238_000, "recording_msid": "ignored" }),
            ),
            now(),
        )
        .unwrap()
        .unwrap();
        assert_eq!(parsed.listened_s, 238);
        assert_eq!(parsed.track.duration_s, 238);
        assert_eq!(parsed.track.album, "OK Computer");
        assert_eq!(parsed.external_id, "1700000000:radiohead:karma police");
    }

    #[test]
    fn accepts_partial_plays_and_seconds_metadata() {
        let parsed = parse_scrobble(
            &payload(
                1_700_000_000,
                json!({ "duration": 200, "duration_played": 100 }),
            ),
            now(),
        )
        .unwrap()
        .unwrap();
        assert_eq!(parsed.listened_s, 100);
        assert_eq!(parsed.track.duration_s, 200);

        let parsed = parse_scrobble(
            &payload(
                1_700_000_000,
                json!({ "duration_ms": 200_000, "duration_played_ms": 100_000 }),
            ),
            now(),
        )
        .unwrap()
        .unwrap();
        assert_eq!(parsed.listened_s, 100);
    }

    #[test]
    fn skips_short_tracks_missing_durations_and_skipped_plays() {
        for additional in [
            json!({}),
            json!({ "duration_ms": 30_000 }),
            json!({ "duration_ms": 200_000, "duration_played_ms": 50_000 }),
        ] {
            assert_eq!(
                parse_scrobble(&payload(1_700_000_000, additional), now()).unwrap(),
                None
            );
        }
    }

    #[test]
    fn rejects_conflicting_duration_fields_and_bad_timestamps() {
        assert!(
            parse_scrobble(
                &payload(
                    1_700_000_000,
                    json!({ "duration": 200, "duration_ms": 200_000 })
                ),
                now()
            )
            .is_err()
        );
        assert!(
            parse_scrobble(
                &payload(1_700_000_000, json!({ "duration": 200, "duration_played": 100, "duration_played_ms": 100_000 })),
                now()
            )
            .is_err()
        );
        assert!(
            parse_scrobble(
                &payload(1_700_000_000, json!({ "duration": 200 })),
                now() + Duration::minutes(6)
            )
            .is_ok()
        );
        assert_eq!(
            parse_scrobble(
                &payload(
                    (now() + Duration::minutes(6)).timestamp(),
                    json!({ "duration": 200 })
                ),
                now()
            ),
            Err("listened_at cannot be in the future")
        );
        let mut missing = payload(1_700_000_000, json!({ "duration": 200 }));
        missing.listened_at = None;
        assert!(parse_scrobble(&missing, now()).is_err());
    }

    #[test]
    fn playing_now_accepts_duration_without_timestamp() {
        let mut listen = payload(1_700_000_000, json!({ "duration_ms": 238_000 }));
        listen.listened_at = None;
        let parsed = parse_playing_now(&listen).unwrap().unwrap();
        assert_eq!(parsed.track.title, "Karma Police");

        let skipped = payload(1_700_000_000, json!({}));
        assert_eq!(parse_playing_now(&skipped).unwrap(), None);
    }
}
