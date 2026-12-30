use std::{process::Stdio, time::Duration};

use axum::http::HeaderMap;
use reqwest::Url;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::{process::Command, time::timeout};

use crate::{db, domain::track::is_youtube_video_id, error::AppError, state::AppState};

const SEARCH_CACHE_TTL_SECONDS: i64 = 3600;
const AUDIO_URL_CACHE_TTL_SECONDS: i64 = 3600;
const MAX_TITLE_CHARS: usize = 200;
const MAX_ARTIST_CHARS: usize = 200;
const MAX_COVER_URL_CHARS: usize = 2048;
const MAX_DURATION_S: i32 = 36_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct YoutubeSearchItem {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_s: i32,
    pub cover_url: String,
}

fn truncate_chars(value: &str, max_chars: usize) -> String {
    value.trim().chars().take(max_chars).collect()
}

fn clean_text(value: Option<&str>, max_chars: usize) -> Option<String> {
    value
        .map(|text| truncate_chars(text, max_chars))
        .filter(|text| !text.is_empty())
}

fn allowed_cover_url(value: &str) -> bool {
    value.starts_with("https://") && value.chars().count() <= MAX_COVER_URL_CHARS
}

fn cover_url_for(entry: &Value, id: &str) -> String {
    let thumbnail = entry
        .get("thumbnails")
        .and_then(Value::as_array)
        .and_then(|thumbnails| {
            thumbnails.iter().rev().find_map(|thumbnail| {
                thumbnail
                    .get("url")
                    .and_then(Value::as_str)
                    .filter(|url| allowed_cover_url(url))
            })
        })
        .or_else(|| {
            entry
                .get("thumbnail")
                .and_then(Value::as_str)
                .filter(|url| allowed_cover_url(url))
        });

    thumbnail
        .map(str::to_owned)
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"))
}

fn duration_seconds(entry: &Value) -> i32 {
    let seconds = entry
        .get("duration")
        .and_then(|value| {
            value
                .as_f64()
                .or_else(|| value.as_str().and_then(|text| text.parse::<f64>().ok()))
        })
        .filter(|value| value.is_finite())
        .map(|value| value.round() as i64)
        .unwrap_or(0);
    seconds.clamp(0, i64::from(MAX_DURATION_S)) as i32
}

fn parse_search_entry(entry: &Value) -> Option<YoutubeSearchItem> {
    let id = entry.get("id").and_then(Value::as_str)?.trim();
    if !is_youtube_video_id(id) {
        return None;
    }
    let title = clean_text(entry.get("title").and_then(Value::as_str), MAX_TITLE_CHARS)?;
    let artist = ["channel", "uploader", "creator", "playlist_uploader"]
        .iter()
        .find_map(|key| clean_text(entry.get(*key).and_then(Value::as_str), MAX_ARTIST_CHARS))
        .unwrap_or_else(|| "YouTube".to_owned());

    Some(YoutubeSearchItem {
        id: id.to_owned(),
        title,
        artist,
        album: String::new(),
        duration_s: duration_seconds(entry),
        cover_url: cover_url_for(entry, id),
    })
}

pub fn parse_search_output(stdout: &[u8]) -> Result<Vec<YoutubeSearchItem>, AppError> {
    let value: Value = serde_json::from_slice(stdout)
        .map_err(|_| AppError::ExternalService("YouTube returned an invalid search response"))?;
    let entries =
        value
            .get("entries")
            .and_then(Value::as_array)
            .ok_or(AppError::ExternalService(
                "YouTube returned an invalid search response",
            ))?;

    Ok(entries.iter().filter_map(parse_search_entry).collect())
}

fn is_allowed_audio_host(url: &Url) -> bool {
    if url.scheme() != "https" {
        return false;
    }
    let Some(host) = url.host_str().map(str::to_ascii_lowercase) else {
        return false;
    };
    host == "youtube.com"
        || host.ends_with(".youtube.com")
        || host == "youtu.be"
        || host == "googlevideo.com"
        || host.ends_with(".googlevideo.com")
}

pub fn parse_audio_output(stdout: &[u8]) -> Result<String, AppError> {
    let text = String::from_utf8_lossy(stdout);
    for line in text.lines() {
        let candidate = line.trim();
        if candidate.is_empty() {
            continue;
        }
        let Ok(url) = Url::parse(candidate) else {
            continue;
        };
        if is_allowed_audio_host(&url) {
            return Ok(url.to_string());
        }
    }
    Err(AppError::ExternalService(
        "YouTube returned an invalid audio URL",
    ))
}

async fn run_ytdlp(state: &AppState, args: &[String]) -> Result<Vec<u8>, AppError> {
    let permit = state
        .ytdlp_slots
        .clone()
        .acquire_owned()
        .await
        .map_err(|_| AppError::ExternalService("YouTube integration is unavailable"))?;

    let mut command = Command::new(&state.config.ytdlp_path);
    command
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    let child = command
        .spawn()
        .map_err(|_| AppError::ExternalService("YouTube integration is unavailable"))?;
    let timeout_duration = Duration::from_secs(state.config.ytdlp_timeout_seconds);
    let output = timeout(timeout_duration, child.wait_with_output())
        .await
        .map_err(|_| AppError::ExternalService("YouTube request timed out"))?
        .map_err(|_| AppError::ExternalService("YouTube request failed"))?;
    drop(permit);

    if !output.status.success() {
        tracing::warn!(status = ?output.status.code(), "yt-dlp exited unsuccessfully");
        return Err(AppError::ExternalService("YouTube request failed"));
    }

    Ok(output.stdout)
}

pub async fn search(
    state: &AppState,
    query: &str,
    limit: i64,
) -> Result<Vec<YoutubeSearchItem>, AppError> {
    let cache_key = format!("youtube:search:{limit}:{}", query.to_lowercase());
    if let Some(cached) = db::get_cached_json(&state.pool, &cache_key).await?
        && let Ok(results) = serde_json::from_value::<Vec<YoutubeSearchItem>>(cached)
    {
        return Ok(results);
    }

    let args = vec![
        "--flat-playlist".to_owned(),
        "--dump-single-json".to_owned(),
        "--no-warnings".to_owned(),
        "--".to_owned(),
        format!("ytsearch{limit}:{query}"),
    ];
    let stdout = run_ytdlp(state, &args).await?;
    let mut results = parse_search_output(&stdout)?;
    results.truncate(limit.max(0) as usize);

    if let Ok(value) = serde_json::to_value(&results) {
        let _ =
            db::set_cached_json(&state.pool, &cache_key, &value, SEARCH_CACHE_TTL_SECONDS).await;
    }

    Ok(results)
}

pub async fn audio_url(
    state: &AppState,
    video_id: &str,
    force_refresh: bool,
) -> Result<String, AppError> {
    if !is_youtube_video_id(video_id) {
        return Err(AppError::Validation(
            "video_id must be an 11 character YouTube video ID".to_owned(),
        ));
    }

    let cache_key = format!("youtube:audio_url:{video_id}");
    if !force_refresh
        && let Some(cached) = db::get_cached_json(&state.pool, &cache_key).await?
        && let Some(url) = cached.as_str()
        && Url::parse(url).is_ok_and(|url| is_allowed_audio_host(&url))
    {
        return Ok(url.to_owned());
    }

    if force_refresh {
        let _ = db::delete_cached_json(&state.pool, &cache_key).await;
    }

    let args = vec![
        "-f".to_owned(),
        "bestaudio/best".to_owned(),
        "-g".to_owned(),
        "--no-warnings".to_owned(),
        "--no-playlist".to_owned(),
        "--".to_owned(),
        format!("https://www.youtube.com/watch?v={video_id}"),
    ];
    let stdout = run_ytdlp(state, &args).await?;
    let audio_url = parse_audio_output(&stdout)?;

    let _ = db::set_cached_json(
        &state.pool,
        &cache_key,
        &Value::String(audio_url.clone()),
        AUDIO_URL_CACHE_TTL_SECONDS,
    )
    .await;

    Ok(audio_url)
}

pub async fn proxy_audio(
    state: &AppState,
    headers: &HeaderMap,
    audio_url: &str,
) -> Result<reqwest::Response, AppError> {
    let mut client_request = state.http.get(audio_url);
    if let Some(range) = headers.get(axum::http::header::RANGE) {
        client_request = client_request.header(axum::http::header::RANGE, range);
    }
    if let Some(if_range) = headers.get(axum::http::header::IF_RANGE) {
        client_request = client_request.header(axum::http::header::IF_RANGE, if_range);
    }

    let response = client_request
        .send()
        .await
        .map_err(|_| AppError::ExternalService("YouTube audio is unavailable"))?;
    if !is_allowed_audio_host(response.url()) {
        return Err(AppError::ExternalService(
            "YouTube audio redirected to an invalid host",
        ));
    }
    Ok(response)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::{is_allowed_audio_host, parse_audio_output, parse_search_output};
    use reqwest::Url;

    #[test]
    fn parses_search_entries_and_ignores_invalid_ids() {
        let payload = serde_json::to_vec(&json!({
            "entries": [
                {
                    "id": "dQw4w9WgXcQ",
                    "title": "  Never Gonna Give You Up  ",
                    "channel": "Rick Astley",
                    "duration": 213.4,
                    "thumbnails": [{"url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"}]
                },
                {"id": "bad", "title": "Ignored"},
                {"id": "abcdefghijk", "title": "   "}
            ]
        }))
        .unwrap();
        let results = parse_search_output(&payload).unwrap();
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].id, "dQw4w9WgXcQ");
        assert_eq!(results[0].title, "Never Gonna Give You Up");
        assert_eq!(results[0].artist, "Rick Astley");
        assert_eq!(results[0].duration_s, 213);
    }

    #[test]
    fn validates_audio_output_hosts() {
        let valid = b"https://rr1---sn-test.googlevideo.com/videoplayback?expire=1\n";
        assert!(parse_audio_output(valid).is_ok());

        let invalid = b"https://example.com/audio.webm\n";
        assert!(parse_audio_output(invalid).is_err());

        let insecure = b"http://rr1---sn-test.googlevideo.com/videoplayback\n";
        assert!(parse_audio_output(insecure).is_err());
    }

    #[test]
    fn allows_youtube_and_googlevideo_hosts_only() {
        assert!(is_allowed_audio_host(
            &Url::parse("https://www.youtube.com/watch?v=x").unwrap()
        ));
        assert!(is_allowed_audio_host(
            &Url::parse("https://rr1---sn.googlevideo.com/videoplayback").unwrap()
        ));
        assert!(!is_allowed_audio_host(
            &Url::parse("https://googlevideo.com.evil.test/audio").unwrap()
        ));
    }
}
