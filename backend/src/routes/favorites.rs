use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};

use crate::{
    auth::AuthUser,
    db::{self, FavoriteRow},
    domain::track::TrackInput,
    error::AppError,
    extract::ApiJson,
    state::AppState,
};

#[derive(Serialize)]
pub struct FavoriteList {
    items: Vec<FavoriteRow>,
}

#[derive(Deserialize)]
pub struct FavoriteBody {
    track: TrackInput,
}

#[derive(Serialize)]
pub struct FavoriteCreated {
    track_id: i64,
}

pub async fn list(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<FavoriteList>, AppError> {
    let items = db::list_favorites(&state.pool, user.id).await?;
    Ok(Json(FavoriteList { items }))
}

pub async fn add(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<FavoriteBody>,
) -> Result<(StatusCode, Json<FavoriteCreated>), AppError> {
    let track = body
        .track
        .normalized()
        .map_err(|message| AppError::Validation(message.to_owned()))?;

    let track_id = db::upsert_track(&state.pool, &track).await?;
    let created = db::add_favorite(&state.pool, user.id, track_id).await?;
    let status = if created {
        StatusCode::CREATED
    } else {
        StatusCode::OK
    };

    Ok((status, Json(FavoriteCreated { track_id })))
}

pub async fn remove(
    State(state): State<AppState>,
    user: AuthUser,
    Path(track_id): Path<i64>,
) -> Result<StatusCode, AppError> {
    db::remove_favorite(&state.pool, user.id, track_id).await?;
    Ok(StatusCode::NO_CONTENT)
}
