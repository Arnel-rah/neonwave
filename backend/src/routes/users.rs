use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
};
use chrono::Utc;
use serde::{Deserialize, Serialize};

use crate::{
    auth::OptionalAuthUser,
    db::{self, Profile, RecentItem, TopArtist, TopTrack},
    domain::{cursor, period::Period},
    error::AppError,
    state::AppState,
};

const DEFAULT_LIMIT: i64 = 20;
const MAX_LIMIT: i64 = 100;

async fn visible_profile(
    state: &AppState,
    pseudo: &str,
    viewer: Option<i64>,
) -> Result<Profile, AppError> {
    let profile = db::find_profile(&state.pool, &pseudo.to_lowercase())
        .await?
        .ok_or(AppError::NotFound("user"))?;

    if !profile.is_public && viewer != Some(profile.id) {
        return Err(AppError::Forbidden);
    }
    Ok(profile)
}

pub async fn profile(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
) -> Result<Json<Profile>, AppError> {
    Ok(Json(visible_profile(&state, &pseudo, viewer).await?))
}

#[derive(Deserialize)]
pub struct RecentQuery {
    limit: Option<i64>,
    before: Option<String>,
}

#[derive(Serialize)]
pub struct RecentPage {
    items: Vec<RecentItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    next_cursor: Option<String>,
}

pub async fn recent(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
    Query(query): Query<RecentQuery>,
) -> Result<Json<RecentPage>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let limit = query.limit.unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT);

    let before = match query.before.as_deref() {
        Some(raw) => Some(
            cursor::decode(raw).ok_or_else(|| AppError::Validation("invalid cursor".to_owned()))?,
        ),
        None => None,
    };

    let mut items = db::recent_scrobbles(&state.pool, profile.id, before, limit + 1).await?;
    let next_cursor = if items.len() as i64 > limit {
        items.truncate(limit as usize);
        items
            .last()
            .map(|item| cursor::encode(item.played_at, item.id))
    } else {
        None
    };

    Ok(Json(RecentPage { items, next_cursor }))
}

#[derive(Deserialize)]
pub struct StatsQuery {
    period: Option<String>,
}

#[derive(Serialize)]
pub struct StatsResponse {
    period: &'static str,
    scrobbles: i64,
    minutes: i64,
    top_artists: Vec<TopArtist>,
    top_tracks: Vec<TopTrack>,
}

pub async fn stats(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
    Query(query): Query<StatsQuery>,
) -> Result<Json<StatsResponse>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;

    let period = Period::parse(query.period.as_deref().unwrap_or("week")).ok_or_else(|| {
        AppError::Validation("period must be week, month, year or all".to_owned())
    })?;
    let since = period.since(Utc::now());

    let (totals, top_artists, top_tracks) = tokio::try_join!(
        db::stats_totals(&state.pool, profile.id, since),
        db::top_artists(&state.pool, profile.id, since),
        db::top_tracks(&state.pool, profile.id, since),
    )?;

    Ok(Json(StatsResponse {
        period: period.as_str(),
        scrobbles: totals.0,
        minutes: totals.1 / 60,
        top_artists,
        top_tracks,
    }))
}

pub async fn now_playing(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
) -> Result<Response, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;

    Ok(match db::now_playing(&state.pool, profile.id).await? {
        Some(row) => Json(row).into_response(),
        None => StatusCode::NO_CONTENT.into_response(),
    })
}
