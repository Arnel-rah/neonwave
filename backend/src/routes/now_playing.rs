use axum::{extract::State, http::StatusCode};
use chrono::{DateTime, Utc};
use serde::Deserialize;

use crate::{
    auth::AuthUser, db, domain::track::TrackInput, error::AppError, extract::ApiJson,
    state::AppState,
};

#[derive(Deserialize)]
pub struct NowPlayingBody {
    track: TrackInput,
    started_at: Option<DateTime<Utc>>,
}

pub async fn set(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<NowPlayingBody>,
) -> Result<StatusCode, AppError> {
    let track = body
        .track
        .normalized()
        .map_err(|message| AppError::Validation(message.to_owned()))?;

    let now = Utc::now();
    let started_at = body.started_at.map_or(now, |value| value.min(now));

    let track_id = db::upsert_track(&state.pool, &track).await?;
    db::set_now_playing(
        &state.pool,
        user.id,
        track_id,
        started_at,
        track.duration_s,
        false,
        "app",
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn clear(State(state): State<AppState>, user: AuthUser) -> Result<StatusCode, AppError> {
    db::clear_now_playing(&state.pool, user.id).await?;
    Ok(StatusCode::NO_CONTENT)
}
