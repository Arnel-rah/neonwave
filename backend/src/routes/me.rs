use axum::{Json, extract::State, http::StatusCode};
use axum_extra::extract::cookie::CookieJar;
use serde::{Deserialize, Serialize};

use crate::{
    auth::{AuthUser, SESSION_COOKIE, clear_cookie},
    error::AppError,
    extract::ApiJson,
    state::AppState,
};

#[derive(Serialize, sqlx::FromRow)]
pub struct UserResponse {
    pub id: i64,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub is_public: bool,
}

pub async fn get_me(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<UserResponse>, AppError> {
    sqlx::query_as::<_, UserResponse>(
        "SELECT id, username, display_name, avatar_url, is_public FROM users WHERE id = $1",
    )
    .bind(user.id)
    .fetch_optional(&state.pool)
    .await?
    .map(Json)
    .ok_or(AppError::Unauthorized)
}

#[derive(Deserialize)]
pub struct UpdateMe {
    is_public: bool,
}

pub async fn update_me(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<UpdateMe>,
) -> Result<Json<UserResponse>, AppError> {
    sqlx::query_as::<_, UserResponse>(
        "UPDATE users SET is_public = $2 WHERE id = $1 \
         RETURNING id, username, display_name, avatar_url, is_public",
    )
    .bind(user.id)
    .bind(body.is_public)
    .fetch_optional(&state.pool)
    .await?
    .map(Json)
    .ok_or(AppError::Unauthorized)
}

pub async fn delete_me(
    State(state): State<AppState>,
    jar: CookieJar,
    user: AuthUser,
) -> Result<(CookieJar, StatusCode), AppError> {
    sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(user.id)
        .execute(&state.pool)
        .await?;

    Ok((
        jar.remove(clear_cookie(SESSION_COOKIE)),
        StatusCode::NO_CONTENT,
    ))
}
