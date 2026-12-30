use axum::{
    Json,
    body::Body,
    extract::{Path, Query, State},
    http::{HeaderMap, Response, StatusCode, header},
};
use serde::{Deserialize, Serialize};

use crate::{
    domain::track::is_youtube_video_id,
    error::AppError,
    state::AppState,
    youtube::{self, YoutubeSearchItem},
};

const DEFAULT_LIMIT: i64 = 10;
const MAX_LIMIT: i64 = 25;
const MAX_QUERY_CHARS: usize = 200;

fn default_limit() -> i64 {
    DEFAULT_LIMIT
}

#[derive(Serialize)]
pub struct YoutubeStatus {
    pub enabled: bool,
}

#[derive(Serialize)]
pub struct YoutubeSearchResponse {
    pub results: Vec<YoutubeSearchItem>,
}

#[derive(Deserialize)]
pub struct YoutubeSearchQuery {
    #[serde(default)]
    pub q: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

fn ensure_enabled(state: &AppState) -> Result<(), AppError> {
    if state.config.ytdlp_enabled {
        Ok(())
    } else {
        Err(AppError::IntegrationNotConfigured(
            "YouTube integration is not enabled",
        ))
    }
}

pub async fn status(State(state): State<AppState>) -> Json<YoutubeStatus> {
    Json(YoutubeStatus {
        enabled: state.config.ytdlp_enabled,
    })
}

pub async fn search(
    State(state): State<AppState>,
    Query(query): Query<YoutubeSearchQuery>,
) -> Result<Json<YoutubeSearchResponse>, AppError> {
    ensure_enabled(&state)?;
    if !(1..=MAX_LIMIT).contains(&query.limit) {
        return Err(AppError::Validation(format!(
            "limit must be between 1 and {MAX_LIMIT}"
        )));
    }
    let search_query = query.q.unwrap_or_default().trim().to_owned();
    if search_query.is_empty() {
        return Err(AppError::Validation("q must not be empty".to_owned()));
    }
    if search_query.chars().count() > MAX_QUERY_CHARS {
        return Err(AppError::Validation(format!(
            "q must be at most {MAX_QUERY_CHARS} characters"
        )));
    }
    if search_query.chars().any(char::is_control) {
        return Err(AppError::Validation(
            "q must not contain control characters".to_owned(),
        ));
    }

    let results = youtube::search(&state, &search_query, query.limit).await?;
    Ok(Json(YoutubeSearchResponse { results }))
}

pub async fn audio(
    Path(video_id): Path<String>,
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Response<Body>, AppError> {
    ensure_enabled(&state)?;
    if !is_youtube_video_id(&video_id) {
        return Err(AppError::Validation(
            "video_id must be an 11 character YouTube video ID".to_owned(),
        ));
    }

    let mut force_refresh = false;
    for attempt in 0..2 {
        let audio_url = youtube::audio_url(&state, &video_id, force_refresh).await?;
        let upstream = youtube::proxy_audio(&state, &headers, &audio_url).await?;
        let status = upstream.status();

        if attempt == 0
            && matches!(
                status,
                StatusCode::FORBIDDEN | StatusCode::GONE | StatusCode::UNAUTHORIZED
            )
        {
            force_refresh = true;
            continue;
        }
        if status == StatusCode::RANGE_NOT_SATISFIABLE {
            let mut builder = Response::builder().status(status);
            if let Some(value) = upstream.headers().get(header::CONTENT_RANGE) {
                builder = builder.header(header::CONTENT_RANGE, value);
            }
            return builder
                .body(Body::empty())
                .map_err(|_| AppError::Internal("failed to build audio response".to_owned()));
        }
        if !status.is_success() {
            return Err(AppError::ExternalService("YouTube audio is unavailable"));
        }

        let mut builder = Response::builder()
            .status(status)
            .header(header::ACCEPT_RANGES, "bytes");
        if let Some(value) = upstream.headers().get(header::CONTENT_TYPE) {
            builder = builder.header(header::CONTENT_TYPE, value);
        }
        if let Some(value) = upstream.headers().get(header::CONTENT_LENGTH) {
            builder = builder.header(header::CONTENT_LENGTH, value);
        }
        if let Some(value) = upstream.headers().get(header::CONTENT_RANGE) {
            builder = builder.header(header::CONTENT_RANGE, value);
        }

        return builder
            .body(Body::from_stream(upstream.bytes_stream()))
            .map_err(|_| AppError::Internal("failed to build audio response".to_owned()));
    }

    Err(AppError::ExternalService("YouTube audio is unavailable"))
}
