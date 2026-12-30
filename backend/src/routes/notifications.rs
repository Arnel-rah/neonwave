use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};

use crate::{auth::AuthUser, db, error::AppError, state::AppState};

const DEFAULT_LIMIT: i64 = 30;
const MAX_LIMIT: i64 = 100;

#[derive(Deserialize)]
pub struct NotificationsQuery {
    limit: Option<i64>,
}

#[derive(Serialize)]
pub struct NotificationsResponse {
    items: Vec<db::NotificationItem>,
    unread_count: i64,
}

pub async fn list(
    State(state): State<AppState>,
    user: AuthUser,
    Query(query): Query<NotificationsQuery>,
) -> Result<Json<NotificationsResponse>, AppError> {
    let limit = query.limit.unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT);
    let items = db::notifications(&state.pool, user.id, limit).await?;
    let unread_count = db::unread_notification_count(&state.pool, user.id).await?;

    Ok(Json(NotificationsResponse {
        items,
        unread_count,
    }))
}

pub async fn mark_read(
    State(state): State<AppState>,
    user: AuthUser,
    Path(notification_id): Path<i64>,
) -> Result<StatusCode, AppError> {
    let updated = db::mark_notification_read(&state.pool, user.id, notification_id).await?;
    if !updated {
        return Err(AppError::NotFound("notification"));
    }
    Ok(StatusCode::NO_CONTENT)
}

pub async fn mark_all_read(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<StatusCode, AppError> {
    db::mark_all_notifications_read(&state.pool, user.id).await?;
    Ok(StatusCode::NO_CONTENT)
}
