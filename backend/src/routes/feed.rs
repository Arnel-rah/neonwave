use axum::{
    Json,
    extract::{Query, State},
};
use serde::{Deserialize, Serialize};

use crate::{auth::AuthUser, db, db::FeedItem, domain::cursor, error::AppError, state::AppState};

const DEFAULT_LIMIT: i64 = 20;
const MAX_LIMIT: i64 = 100;

#[derive(Deserialize)]
pub struct FeedQuery {
    limit: Option<i64>,
    before: Option<String>,
}

#[derive(Serialize)]
pub struct FeedPage {
    items: Vec<FeedItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    next_cursor: Option<String>,
}

pub async fn get_feed(
    State(state): State<AppState>,
    user: AuthUser,
    Query(query): Query<FeedQuery>,
) -> Result<Json<FeedPage>, AppError> {
    let limit = query.limit.unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT);

    let before = match query.before.as_deref() {
        Some(raw) => Some(
            cursor::decode(raw).ok_or_else(|| AppError::Validation("invalid cursor".to_owned()))?,
        ),
        None => None,
    };

    let mut items = db::feed(&state.pool, user.id, before, limit + 1).await?;
    let next_cursor = if items.len() as i64 > limit {
        items.truncate(limit as usize);
        items
            .last()
            .map(|item| cursor::encode(item.played_at, item.id))
    } else {
        None
    };

    Ok(Json(FeedPage { items, next_cursor }))
}
