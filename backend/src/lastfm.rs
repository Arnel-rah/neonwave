use std::time::Duration;

use chrono::{DateTime, Utc};
use reqwest::Client;
use serde_json::Value;
use thiserror::Error;

const REQUEST_TIMEOUT: Duration = Duration::from_secs(15);
const TRACK_IMAGE_SIZES: &[&str] = &["mega", "extralarge", "large", "medium", "small"];

#[derive(Debug, Error)]
pub enum LastFmError {
    #[error("Last.fm user not found")]
    UserNotFound,
    #[error("Last.fm rate limit exceeded")]
    RateLimited,
    #[error("Last.fm request failed")]
    RequestFailed,
    #[error("Last.fm returned an unexpected response")]
    UnexpectedResponse,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecentTracksPage {
    pub tracks: Vec<LastFmTrack>,
    pub page: u32,
    pub total_pages: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct LastFmTrack {
    pub artist: String,
    pub title: String,
    pub album: String,
    pub played_at: DateTime<Utc>,
    pub cover_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LastFmTrackInfo {
    pub duration_s: i32,
    pub album: Option<String>,
    pub cover_url: Option<String>,
}

pub struct RecentTracksQuery<'a> {
    pub username: &'a str,
    pub limit: u16,
    pub page: Option<u32>,
    pub from: Option<i64>,
    pub to: Option<i64>,
}

pub async fn recent_tracks(
    http: &Client,
    base_url: &str,
    api_key: &str,
    query: RecentTracksQuery<'_>,
) -> Result<RecentTracksPage, LastFmError> {
    let RecentTracksQuery {
        username,
        limit,
        page,
        from,
        to,
    } = query;
    let mut params = vec![
        ("method", "user.getRecentTracks".to_owned()),
        ("user", username.to_owned()),
        ("api_key", api_key.to_owned()),
        ("format", "json".to_owned()),
        ("limit", limit.to_string()),
        ("extended", "0".to_owned()),
    ];
    if let Some(page) = page {
        params.push(("page", page.to_string()));
    }
    if let Some(from) = from {
        params.push(("from", from.to_string()));
    }
    if let Some(to) = to {
        params.push(("to", to.to_string()));
    }

    let value = get_json(http, base_url, &params, false).await?;
    parse_recent_tracks(&value)
}

pub async fn track_info(
    http: &Client,
    base_url: &str,
    api_key: &str,
    artist: &str,
    title: &str,
) -> Result<Option<LastFmTrackInfo>, LastFmError> {
    let params = vec![
        ("method", "track.getInfo".to_owned()),
        ("artist", artist.to_owned()),
        ("track", title.to_owned()),
        ("autocorrect", "1".to_owned()),
        ("api_key", api_key.to_owned()),
        ("format", "json".to_owned()),
    ];
    let value = get_json(http, base_url, &params, true).await?;
    parse_track_info(&value)
}

async fn get_json(
    http: &Client,
    base_url: &str,
    params: &[(&str, String)],
    allow_not_found: bool,
) -> Result<Value, LastFmError> {
    let response = http
        .get(base_url)
        .query(params)
        .timeout(REQUEST_TIMEOUT)
        .send()
        .await
        .map_err(|error| {
            tracing::warn!(
                error = %error.without_url(),
                "Last.fm request failed"
            );
            LastFmError::RequestFailed
        })?;
    let status = response.status();
    let value: Value = response.json().await.map_err(|error| {
        tracing::warn!(
            error = %error.without_url(),
            "Last.fm returned invalid JSON"
        );
        LastFmError::UnexpectedResponse
    })?;

    if let Some(error) = value.get("error") {
        let code = error
            .as_i64()
            .or_else(|| error.as_str().and_then(|raw| raw.parse().ok()));
        let message = value
            .get("message")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_lowercase();
        tracing::warn!(code, message = %message, "Last.fm API error");
        if message.contains("user not found") || message.contains("invalid user") {
            return Err(LastFmError::UserNotFound);
        }
        if code == Some(29) {
            return Err(LastFmError::RateLimited);
        }
        if allow_not_found
            && (message.contains("not found") || message.contains("invalid resource"))
        {
            return Ok(Value::Null);
        }
        return Err(LastFmError::UnexpectedResponse);
    }

    if !status.is_success() {
        return Err(LastFmError::RequestFailed);
    }
    Ok(value)
}

fn parse_recent_tracks(value: &Value) -> Result<RecentTracksPage, LastFmError> {
    let raw_tracks = value
        .get("recenttracks")
        .and_then(|recent| recent.get("track"))
        .ok_or(LastFmError::UnexpectedResponse)?;
    let raw_tracks = match raw_tracks {
        Value::Array(items) => items.as_slice(),
        Value::Object(_) => std::slice::from_ref(raw_tracks),
        _ => return Err(LastFmError::UnexpectedResponse),
    };

    let mut tracks = Vec::new();
    for raw_track in raw_tracks {
        if raw_track
            .get("@attr")
            .and_then(|attr| attr.get("nowplaying"))
            .and_then(Value::as_str)
            .is_some_and(|flag| flag.eq_ignore_ascii_case("true"))
        {
            continue;
        }
        let Some(played_at) = value_i64(raw_track.get("date").and_then(|date| date.get("uts")))
            .and_then(|timestamp| DateTime::from_timestamp(timestamp, 0))
        else {
            continue;
        };
        let Some(artist) = raw_track
            .get("artist")
            .and_then(text_field)
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
        else {
            continue;
        };
        let Some(title) = raw_track
            .get("name")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
        else {
            continue;
        };
        let album = raw_track
            .get("album")
            .and_then(text_field)
            .map(str::trim)
            .unwrap_or_default()
            .to_owned();
        let cover_url = raw_track.get("image").and_then(image_url);

        tracks.push(LastFmTrack {
            artist,
            title,
            album,
            played_at,
            cover_url,
        });
    }

    let attr = value
        .get("recenttracks")
        .and_then(|recent| recent.get("@attr"));
    let page = attr
        .and_then(|attr| value_u32(attr.get("page")))
        .unwrap_or(1);
    let total_pages = attr
        .and_then(|attr| value_u32(attr.get("totalPages")))
        .unwrap_or(1)
        .max(1);

    Ok(RecentTracksPage {
        tracks,
        page,
        total_pages,
    })
}

fn parse_track_info(value: &Value) -> Result<Option<LastFmTrackInfo>, LastFmError> {
    if value.is_null() {
        return Ok(None);
    }
    let Some(track) = value.get("track") else {
        return Err(LastFmError::UnexpectedResponse);
    };
    let duration_ms = value_i64(track.get("duration")).unwrap_or_default();
    if duration_ms <= 0 {
        return Ok(None);
    }
    let Ok(duration_s) = i32::try_from(duration_ms.saturating_add(999) / 1000) else {
        return Ok(None);
    };
    let album = track.get("album");
    let album_title = album
        .and_then(|album| album.get("title"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|title| !title.is_empty())
        .map(str::to_owned);
    let cover_url = album
        .and_then(|album| album.get("image"))
        .and_then(image_url);

    Ok(Some(LastFmTrackInfo {
        duration_s,
        album: album_title,
        cover_url,
    }))
}

fn image_url(images: &Value) -> Option<String> {
    let images = images.as_array()?;
    TRACK_IMAGE_SIZES.iter().find_map(|size| {
        images.iter().find_map(|image| {
            let image_size = image.get("size").and_then(Value::as_str)?;
            if !image_size.eq_ignore_ascii_case(size) {
                return None;
            }
            let url = image.get("#text").and_then(Value::as_str)?.trim();
            if url.starts_with("https://") {
                Some(url.to_owned())
            } else {
                None
            }
        })
    })
}

fn text_field(value: &Value) -> Option<&str> {
    value
        .as_str()
        .or_else(|| value.get("#text").and_then(Value::as_str))
}

fn value_i64(value: Option<&Value>) -> Option<i64> {
    let value = value?;
    value
        .as_i64()
        .or_else(|| value.as_str().and_then(|raw| raw.trim().parse().ok()))
        .or_else(|| {
            value
                .as_f64()
                .filter(|number| number.is_finite())
                .map(|number| number as i64)
        })
}

fn value_u32(value: Option<&Value>) -> Option<u32> {
    let value = value_i64(value)?;
    u32::try_from(value).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_recent_tracks_and_skips_now_playing() {
        let value = json!({
            "recenttracks": {
                "track": [
                    {
                        "artist": { "#text": "Radiohead", "mbid": "" },
                        "name": "Karma Police",
                        "album": { "#text": "OK Computer" },
                        "date": { "uts": "1700000000" },
                        "image": [
                            { "size": "small", "#text": "https://example.com/s.jpg" },
                            { "size": "large", "#text": "https://example.com/l.jpg" }
                        ],
                        "@attr": {}
                    },
                    {
                        "artist": { "#text": "Radiohead" },
                        "name": "Now Playing",
                        "@attr": { "nowplaying": "true" }
                    }
                ],
                "@attr": { "page": "2", "totalPages": "5" }
            }
        });
        let page = parse_recent_tracks(&value).unwrap();
        assert_eq!(page.page, 2);
        assert_eq!(page.total_pages, 5);
        assert_eq!(page.tracks.len(), 1);
        let track = &page.tracks[0];
        assert_eq!(track.artist, "Radiohead");
        assert_eq!(track.title, "Karma Police");
        assert_eq!(track.album, "OK Computer");
        assert_eq!(track.played_at.timestamp(), 1_700_000_000);
        assert_eq!(
            track.cover_url.as_deref(),
            Some("https://example.com/l.jpg")
        );
    }

    #[test]
    fn accepts_single_object_and_plain_string_artist() {
        let value = json!({
            "recenttracks": {
                "track": {
                    "artist": "Radiohead",
                    "name": "Creep",
                    "date": { "uts": 1700000000 },
                    "image": []
                },
                "@attr": { "page": 1, "totalPages": 1 }
            }
        });
        let page = parse_recent_tracks(&value).unwrap();
        assert_eq!(page.tracks.len(), 1);
        assert_eq!(page.tracks[0].artist, "Radiohead");
        assert_eq!(page.tracks[0].cover_url, None);
    }

    #[test]
    fn parses_track_info_and_ignores_insecure_images() {
        let value = json!({
            "track": {
                "duration": "238000",
                "album": {
                    "title": "OK Computer",
                    "image": [
                        { "size": "extralarge", "#text": "http://example.com/cover.jpg" }
                    ]
                }
            }
        });
        let info = parse_track_info(&value).unwrap().unwrap();
        assert_eq!(info.duration_s, 238);
        assert_eq!(info.album.as_deref(), Some("OK Computer"));
        assert_eq!(info.cover_url, None);

        assert_eq!(parse_track_info(&Value::Null).unwrap(), None);
        let no_duration = json!({ "track": { "duration": "0" } });
        assert_eq!(parse_track_info(&no_duration).unwrap(), None);
    }
}
