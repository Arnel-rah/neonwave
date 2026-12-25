use axum::{
    Json,
    body::Body,
    extract::State,
    http::{HeaderValue, Response, StatusCode, header},
};
use axum_extra::extract::cookie::CookieJar;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::{
    auth::{AuthUser, SESSION_COOKIE, clear_cookie},
    db::{self, NowPlayingRow},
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
    pub imports_private: bool,
}

pub async fn get_me(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<UserResponse>, AppError> {
    sqlx::query_as::<_, UserResponse>(
        "SELECT id, username, display_name, avatar_url, is_public, imports_private \
         FROM users WHERE id = $1",
    )
    .bind(user.id)
    .fetch_optional(&state.pool)
    .await?
    .map(Json)
    .ok_or(AppError::Unauthorized)
}

#[derive(Deserialize)]
pub struct UpdateMe {
    is_public: Option<bool>,
    imports_private: Option<bool>,
}

pub async fn update_me(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<UpdateMe>,
) -> Result<Json<UserResponse>, AppError> {
    let mut tx = state.pool.begin().await?;
    let updated = sqlx::query_as::<_, UserResponse>(
        "UPDATE users \
         SET is_public = COALESCE($2, is_public), \
             imports_private = COALESCE($3, imports_private) \
         WHERE id = $1 \
         RETURNING id, username, display_name, avatar_url, is_public, imports_private",
    )
    .bind(user.id)
    .bind(body.is_public)
    .bind(body.imports_private)
    .fetch_optional(&mut *tx)
    .await?;

    if let Some(imports_private) = body.imports_private {
        sqlx::query(
            "UPDATE scrobbles SET is_private = $2 \
             WHERE user_id = $1 AND source <> 'app'",
        )
        .bind(user.id)
        .bind(imports_private)
        .execute(&mut *tx)
        .await?;
        sqlx::query(
            "UPDATE now_playing SET is_private = $2 \
             WHERE user_id = $1 AND source <> 'app'",
        )
        .bind(user.id)
        .bind(imports_private)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;

    updated.map(Json).ok_or(AppError::Unauthorized)
}

#[derive(Serialize, sqlx::FromRow)]
pub struct ExportedUser {
    pub id: i64,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub is_public: bool,
    pub imports_private: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct ExportedScrobble {
    pub id: i64,
    pub played_at: DateTime<Utc>,
    pub listened_s: i32,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_s: i32,
    pub cover_url: Option<String>,
    pub source: String,
    pub is_private: bool,
}

#[derive(Serialize)]
pub struct UserExport {
    pub exported_at: DateTime<Utc>,
    pub schema_version: &'static str,
    pub user: ExportedUser,
    pub scrobbles: Vec<ExportedScrobble>,
    pub following: Vec<String>,
    pub followers: Vec<String>,
    pub now_playing: Option<NowPlayingRow>,
}

pub async fn export_me(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Response<Body>, AppError> {
    let exported_user = sqlx::query_as::<_, ExportedUser>(
        "SELECT id, username, display_name, avatar_url, is_public, imports_private, created_at \
         FROM users WHERE id = $1",
    )
    .bind(user.id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AppError::Unauthorized)?;

    let (scrobbles, following, followers, now_playing) = tokio::try_join!(
        sqlx::query_as::<_, ExportedScrobble>(
            "SELECT s.id, s.played_at, s.listened_s, t.title, t.artist, t.album, \
                    t.duration_s, t.cover_url, s.source, s.is_private \
             FROM scrobbles s \
             JOIN tracks t ON t.id = s.track_id \
             WHERE s.user_id = $1 \
             ORDER BY s.played_at DESC, s.id DESC",
        )
        .bind(user.id)
        .fetch_all(&state.pool),
        sqlx::query_scalar::<_, String>(
            "SELECT u.username \
             FROM follows f \
             JOIN users u ON u.id = f.followed_id \
             WHERE f.follower_id = $1 \
             ORDER BY u.username ASC",
        )
        .bind(user.id)
        .fetch_all(&state.pool),
        sqlx::query_scalar::<_, String>(
            "SELECT u.username \
             FROM follows f \
             JOIN users u ON u.id = f.follower_id \
             WHERE f.followed_id = $1 \
             ORDER BY u.username ASC",
        )
        .bind(user.id)
        .fetch_all(&state.pool),
        db::now_playing(&state.pool, user.id, true),
    )?;

    let payload = UserExport {
        exported_at: Utc::now(),
        schema_version: "1.1",
        user: exported_user,
        scrobbles,
        following,
        followers,
        now_playing,
    };

    let body = serde_json::to_vec_pretty(&payload)
        .map_err(|error| AppError::Internal(error.to_string()))?;
    let disposition = format!(
        "attachment; filename=\"auralus-export-{}.json\"",
        payload.user.username
    );
    let disposition = HeaderValue::from_str(&disposition)
        .map_err(|error| AppError::Internal(error.to_string()))?;

    Response::builder()
        .status(StatusCode::OK)
        .header(
            header::CONTENT_TYPE,
            HeaderValue::from_static("application/json; charset=utf-8"),
        )
        .header(header::CONTENT_DISPOSITION, disposition)
        .body(Body::from(body))
        .map_err(|error| AppError::Internal(error.to_string()))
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
        jar.remove(clear_cookie(&state, SESSION_COOKIE)),
        StatusCode::NO_CONTENT,
    ))
}
