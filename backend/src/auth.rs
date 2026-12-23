use axum::{extract::FromRequestParts, http::request::Parts};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use sqlx::PgExecutor;
use time::Duration;
use uuid::Uuid;

use crate::{error::AppError, state::AppState};

pub const SESSION_COOKIE: &str = "auralus_session";
pub const SIGNUP_COOKIE: &str = "auralus_signup";
pub const STATE_COOKIE: &str = "auralus_oauth_state";
pub const SESSION_DAYS: i32 = 30;

pub fn build_cookie(
    state: &AppState,
    name: &'static str,
    value: String,
    max_age: Duration,
) -> Cookie<'static> {
    Cookie::build((name, value))
        .http_only(true)
        .secure(state.config.cookie_secure)
        .same_site(SameSite::None)
        .path("/")
        .max_age(max_age)
        .build()
}

pub fn clear_cookie(name: &'static str) -> Cookie<'static> {
    Cookie::build((name, "")).path("/").build()
}

pub async fn create_session<'e, E>(executor: E, user_id: i64) -> Result<Uuid, sqlx::Error>
where
    E: PgExecutor<'e>,
{
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO sessions (id, user_id, expires_at) \
         VALUES ($1, $2, now() + make_interval(days => $3))",
    )
    .bind(id)
    .bind(user_id)
    .bind(SESSION_DAYS)
    .execute(executor)
    .await?;
    Ok(id)
}

async fn session_user(parts: &Parts, state: &AppState) -> Result<Option<i64>, sqlx::Error> {
    let jar = CookieJar::from_headers(&parts.headers);
    let Some(session_id) = jar
        .get(SESSION_COOKIE)
        .and_then(|cookie| Uuid::parse_str(cookie.value()).ok())
    else {
        return Ok(None);
    };

    sqlx::query_scalar("SELECT user_id FROM sessions WHERE id = $1 AND expires_at > now()")
        .bind(session_id)
        .fetch_optional(&state.pool)
        .await
}

pub struct AuthUser {
    pub id: i64,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        session_user(parts, state)
            .await?
            .map(|id| AuthUser { id })
            .ok_or(AppError::Unauthorized)
    }
}

pub struct OptionalAuthUser(pub Option<i64>);

impl FromRequestParts<AppState> for OptionalAuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        Ok(Self(session_user(parts, state).await?))
    }
}
