use axum::{
    Json,
    body::Body,
    extract::{Path, Query, State},
    http::{HeaderMap, Response, header},
};
use reqwest::Url;
use serde::Deserialize;
use serde_json::Value;
use std::collections::BTreeMap;

use crate::{db, error::AppError, state::AppState};

const JAMENDO_BASE: &str = "https://api.jamendo.com/v3.0";
const TRACKS_CACHE_TTL_SECONDS: i64 = 3600;
const TRENDS_CACHE_TTL_SECONDS: i64 = 21600;
const AUDIO_URL_CACHE_TTL_SECONDS: i64 = 21600;
const DEFAULT_LIMIT: i64 = 10;
const MAX_LIMIT: i64 = 50;
const DEFAULT_AUDIOFORMAT: &str = "mp32";

fn default_limit() -> i64 {
    DEFAULT_LIMIT
}

fn default_audioformat() -> String {
    DEFAULT_AUDIOFORMAT.to_owned()
}

fn default_period() -> String {
    "week".to_owned()
}

#[derive(Deserialize)]
pub struct JamendoTracksQuery {
    #[serde(default)]
    pub q: Option<String>,
    #[serde(default)]
    pub tags: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
    #[serde(default)]
    pub offset: Option<i64>,
    #[serde(default = "default_audioformat")]
    pub audioformat: String,
}

#[derive(Deserialize)]
pub struct JamendoTrendsQuery {
    #[serde(default = "default_period")]
    pub period: String,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

pub async fn tracks(
    State(state): State<AppState>,
    Query(query): Query<JamendoTracksQuery>,
) -> Result<Json<Value>, AppError> {
    let client_id = state
        .config
        .jamendo_client_id
        .as_deref()
        .ok_or_else(|| AppError::Internal("Jamendo API is not configured".to_owned()))?;

    validate_limit(query.limit)?;
    validate_audioformat(&query.audioformat)?;

    let mut params = BTreeMap::new();
    params.insert("client_id".to_owned(), client_id.to_owned());
    params.insert("format".to_owned(), "json".to_owned());
    params.insert("limit".to_owned(), query.limit.to_string());

    if let Some(offset) = query.offset {
        params.insert("offset".to_owned(), offset.to_string());
    }
    if let Some(q) = query.q {
        let trimmed = q.trim();
        if !trimmed.is_empty() {
            params.insert("search".to_owned(), trimmed.to_owned());
        }
    }
    if let Some(tags) = query.tags {
        let trimmed = tags.trim();
        if !trimmed.is_empty() {
            params.insert("tags".to_owned(), trimmed.to_owned());
        }
    }
    params.insert("audioformat".to_owned(), query.audioformat);

    let cache_key = format!(
        "jamendo:tracks:{}",
        serde_json::to_string(&params).map_err(|e| AppError::Internal(e.to_string()))?
    );

    if let Some(cached) = db::get_cached_json(&state.pool, &cache_key).await? {
        return Ok(Json(cached));
    }

    let url = Url::parse_with_params(&format!("{}/tracks/", JAMENDO_BASE), &params)
        .map_err(|e| AppError::Internal(e.to_string()))?;
    let value = fetch_jamendo_json(&state.http, url).await?;

    let _ = db::set_cached_json(&state.pool, &cache_key, &value, TRACKS_CACHE_TTL_SECONDS).await;

    Ok(Json(value))
}

pub async fn trends(
    State(state): State<AppState>,
    Query(query): Query<JamendoTrendsQuery>,
) -> Result<Json<Value>, AppError> {
    let client_id = state
        .config
        .jamendo_client_id
        .as_deref()
        .ok_or_else(|| AppError::Internal("Jamendo API is not configured".to_owned()))?;

    validate_limit(query.limit)?;
    let order = period_order(&query.period)?;
    validate_audioformat(DEFAULT_AUDIOFORMAT)?;

    let mut params = BTreeMap::new();
    params.insert("client_id".to_owned(), client_id.to_owned());
    params.insert("format".to_owned(), "json".to_owned());
    params.insert("limit".to_owned(), query.limit.to_string());
    params.insert("order".to_owned(), order.to_owned());
    params.insert("audioformat".to_owned(), DEFAULT_AUDIOFORMAT.to_owned());

    let cache_key = format!(
        "jamendo:trends:{}",
        serde_json::to_string(&params).map_err(|e| AppError::Internal(e.to_string()))?
    );

    if let Some(cached) = db::get_cached_json(&state.pool, &cache_key).await? {
        return Ok(Json(cached));
    }

    let url = Url::parse_with_params(&format!("{}/tracks/", JAMENDO_BASE), &params)
        .map_err(|e| AppError::Internal(e.to_string()))?;
    let value = fetch_jamendo_json(&state.http, url).await?;

    let _ = db::set_cached_json(&state.pool, &cache_key, &value, TRENDS_CACHE_TTL_SECONDS).await;

    Ok(Json(value))
}

pub async fn audio(
    Path(track_id): Path<String>,
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Response<Body>, AppError> {
    let client_id = state
        .config
        .jamendo_client_id
        .as_deref()
        .ok_or_else(|| AppError::Internal("Jamendo API is not configured".to_owned()))?;

    let cache_key = format!("jamendo:audio_url:{track_id}");
    let cached_audio_url = db::get_cached_json(&state.pool, &cache_key)
        .await?
        .and_then(|value| value.as_str().map(str::to_owned));

    let audio_url = match cached_audio_url {
        Some(url) => url,
        None => {
            let mut params = BTreeMap::new();
            params.insert("client_id".to_owned(), client_id.to_owned());
            params.insert("format".to_owned(), "json".to_owned());
            params.insert("id".to_owned(), track_id);

            let url = Url::parse_with_params(&format!("{}/tracks/", JAMENDO_BASE), &params)
                .map_err(|e| AppError::Internal(e.to_string()))?;
            let value = fetch_jamendo_json(&state.http, url).await?;

            let audio_url = value
                .get("results")
                .and_then(|results| results.as_array())
                .and_then(|tracks| tracks.first())
                .and_then(|track| track.get("audio"))
                .and_then(|audio| audio.as_str())
                .ok_or_else(|| AppError::NotFound("track"))?
                .to_owned();

            let _ = db::set_cached_json(
                &state.pool,
                &cache_key,
                &serde_json::Value::String(audio_url.clone()),
                AUDIO_URL_CACHE_TTL_SECONDS,
            )
            .await;
            audio_url
        }
    };

    let mut client_request = state.http.get(audio_url);
    if let Some(range) = headers.get(header::RANGE) {
        client_request = client_request.header(header::RANGE, range);
    }
    if let Some(if_range) = headers.get(header::IF_RANGE) {
        client_request = client_request.header(header::IF_RANGE, if_range);
    }

    let jamendo_response = client_request
        .send()
        .await
        .map_err(|e| AppError::Internal(format!("failed to fetch Jamendo audio: {e}")))?;

    let status = jamendo_response.status();
    if !status.is_success() {
        return Err(AppError::Internal(format!(
            "Jamendo audio returned {status}"
        )));
    }

    let mut builder = Response::builder()
        .status(status)
        .header(header::ACCEPT_RANGES, "bytes");

    if let Some(value) = jamendo_response.headers().get(header::CONTENT_TYPE) {
        builder = builder.header(header::CONTENT_TYPE, value);
    }
    if let Some(value) = jamendo_response.headers().get(header::CONTENT_LENGTH) {
        builder = builder.header(header::CONTENT_LENGTH, value);
    }
    if let Some(value) = jamendo_response.headers().get(header::CONTENT_RANGE) {
        builder = builder.header(header::CONTENT_RANGE, value);
    }

    builder
        .body(Body::from_stream(jamendo_response.bytes_stream()))
        .map_err(|e| AppError::Internal(e.to_string()))
}

fn validate_limit(limit: i64) -> Result<(), AppError> {
    if !(1..=MAX_LIMIT).contains(&limit) {
        return Err(AppError::Validation(format!(
            "limit must be between 1 and {}",
            MAX_LIMIT
        )));
    }
    Ok(())
}

fn validate_audioformat(audioformat: &str) -> Result<(), AppError> {
    match audioformat {
        "mp31" | "mp32" | "ogg" | "flac" => Ok(()),
        _ => Err(AppError::Validation(
            "audioformat must be mp31, mp32, ogg or flac".to_owned(),
        )),
    }
}

fn period_order(period: &str) -> Result<&'static str, AppError> {
    match period {
        "week" => Ok("listens_week"),
        "month" => Ok("listens_month"),
        "year" | "all" => Ok("listens_total"),
        _ => Err(AppError::Validation(
            "period must be week, month, year or all".to_owned(),
        )),
    }
}

async fn fetch_jamendo_json(http: &reqwest::Client, url: Url) -> Result<Value, AppError> {
    let response = http
        .get(url)
        .timeout(std::time::Duration::from_secs(10))
        .send()
        .await
        .map_err(|e| AppError::Internal(e.to_string()))?;

    let status = response.status();
    if !status.is_success() {
        return Err(AppError::Internal(format!("Jamendo API returned {status}")));
    }

    response
        .json()
        .await
        .map_err(|e| AppError::Internal(e.to_string()))
}
