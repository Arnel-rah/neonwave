use axum::{
    Json,
    extract::{Query, State},
};
use chrono::Utc;
use serde::{Deserialize, Serialize};

use crate::{
    db::{self, TrendAlbum, TrendArtist, TrendTrack},
    domain::period::Period,
    error::AppError,
    state::AppState,
};

const TOP_LIMIT: i64 = 10;

#[derive(Deserialize)]
pub struct TrendsQuery {
    period: Option<String>,
}

#[derive(Serialize)]
pub struct TrendsResponse {
    period: &'static str,
    scrobbles: i64,
    listeners: i64,
    artists: i64,
    albums: i64,
    top_artists: Vec<TrendArtist>,
    top_albums: Vec<TrendAlbum>,
    top_tracks: Vec<TrendTrack>,
}

pub async fn trends(
    State(state): State<AppState>,
    Query(query): Query<TrendsQuery>,
) -> Result<Json<TrendsResponse>, AppError> {
    let period = Period::parse(query.period.as_deref().unwrap_or("week")).ok_or_else(|| {
        AppError::Validation("period must be week, month, year or all".to_owned())
    })?;
    let since = period.since(Utc::now());

    let (totals, top_artists, top_albums, top_tracks) = tokio::try_join!(
        db::trend_totals(&state.pool, since),
        db::trend_artists(&state.pool, since, TOP_LIMIT),
        db::trend_albums(&state.pool, since, TOP_LIMIT),
        db::trend_tracks(&state.pool, since, TOP_LIMIT),
    )?;

    Ok(Json(TrendsResponse {
        period: period.as_str(),
        scrobbles: totals.scrobbles,
        listeners: totals.listeners,
        artists: totals.artists,
        albums: totals.albums,
        top_artists,
        top_albums,
        top_tracks,
    }))
}
