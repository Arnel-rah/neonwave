use axum::{
    extract::{Path, State},
    http::StatusCode,
};

use crate::{auth::AuthUser, db, error::AppError, state::AppState};

pub async fn follow(
    State(state): State<AppState>,
    user: AuthUser,
    Path(pseudo): Path<String>,
) -> Result<StatusCode, AppError> {
    let target = db::find_profile(&state.pool, &pseudo.to_lowercase())
        .await?
        .ok_or(AppError::NotFound("user"))?;

    if target.id == user.id {
        return Err(AppError::Validation(
            "you cannot follow yourself".to_owned(),
        ));
    }

    db::follow(&state.pool, user.id, target.id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn unfollow(
    State(state): State<AppState>,
    user: AuthUser,
    Path(pseudo): Path<String>,
) -> Result<StatusCode, AppError> {
    db::unfollow_by_username(&state.pool, user.id, &pseudo.to_lowercase()).await?;
    Ok(StatusCode::NO_CONTENT)
}
