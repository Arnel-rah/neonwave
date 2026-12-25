use axum::{Json, extract::State, http::StatusCode};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};

use crate::{
    auth::AuthUser,
    db,
    domain::{scrobble, track::TrackInput},
    error::AppError,
    extract::ApiJson,
    state::AppState,
};

#[derive(Deserialize)]
pub struct ScrobbleBody {
    track: TrackInput,
    played_at: DateTime<Utc>,
    listened_s: i32,
}

#[derive(Serialize)]
pub struct ScrobbleCreated {
    id: i64,
}

pub async fn create(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<ScrobbleBody>,
) -> Result<(StatusCode, Json<ScrobbleCreated>), AppError> {
    let track = body
        .track
        .normalized()
        .map_err(|message| AppError::Validation(message.to_owned()))?;

    if body.played_at > Utc::now() + Duration::minutes(5) {
        return Err(AppError::Validation(
            "played_at cannot be in the future".to_owned(),
        ));
    }

    scrobble::validate(track.duration_s, body.listened_s)?;

    let (id, created) = db::insert_scrobble(
        &state.pool,
        db::NewScrobble {
            user_id: user.id,
            track: &track,
            played_at: body.played_at,
            listened_s: body.listened_s,
            source: "app",
            external_id: None,
            is_private: false,
        },
    )
    .await?;

    let status = if created {
        StatusCode::CREATED
    } else {
        StatusCode::OK
    };
    Ok((status, Json(ScrobbleCreated { id })))
}
