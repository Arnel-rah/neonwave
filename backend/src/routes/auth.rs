use axum::{
    Json,
    extract::{Query, State},
    http::{
        HeaderMap, StatusCode,
        header::{ACCEPT, USER_AGENT},
    },
    response::Redirect,
};
use axum_extra::extract::cookie::CookieJar;
use serde::{Deserialize, Serialize};
use time::Duration;
use uuid::Uuid;

use super::me::UserResponse;
use crate::{
    auth::{
        SESSION_COOKIE, SESSION_DAYS, SIGNUP_COOKIE, STATE_COOKIE, bearer_uuid, build_cookie,
        clear_cookie, create_session, session_id_from_headers,
    },
    domain::username,
    error::AppError,
    state::AppState,
};

const AUTHORIZE_URL: &str = "https://github.com/login/oauth/authorize";
const TOKEN_URL: &str = "https://github.com/login/oauth/access_token";
const USER_URL: &str = "https://api.github.com/user";

fn session_redirect(origin: &str, session: Uuid) -> String {
    format!("{origin}/#session={session}")
}

fn signup_redirect(origin: &str, pending_id: Uuid) -> String {
    format!("{origin}/choose-username#signup={pending_id}")
}

fn redirect_uri(state: &AppState) -> String {
    format!(
        "{}/api/v1/auth/github/callback",
        state.config.api_base_url.trim_end_matches('/')
    )
}

fn internal(error: reqwest::Error) -> AppError {
    AppError::Internal(error.without_url().to_string())
}

pub async fn login(State(state): State<AppState>, jar: CookieJar) -> (CookieJar, Redirect) {
    let oauth_state = Uuid::new_v4().simple().to_string();

    let mut url = reqwest::Url::parse(AUTHORIZE_URL).expect("constant URL is valid");
    url.query_pairs_mut()
        .append_pair("client_id", &state.config.github_client_id)
        .append_pair("redirect_uri", &redirect_uri(&state))
        .append_pair("state", &oauth_state);

    let jar = jar.add(build_cookie(
        &state,
        STATE_COOKIE,
        oauth_state,
        Duration::minutes(10),
    ));
    (jar, Redirect::to(url.as_str()))
}

#[derive(Deserialize)]
pub struct CallbackQuery {
    code: Option<String>,
    state: Option<String>,
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
}

#[derive(Deserialize)]
struct GithubUser {
    id: i64,
    login: String,
    name: Option<String>,
    avatar_url: Option<String>,
}

async fn fetch_github_user(state: &AppState, code: &str) -> Result<GithubUser, AppError> {
    let token: TokenResponse = state
        .http
        .post(TOKEN_URL)
        .timeout(std::time::Duration::from_secs(10))
        .header(ACCEPT, "application/json")
        .json(&serde_json::json!({
            "client_id": state.config.github_client_id,
            "client_secret": state.config.github_client_secret,
            "code": code,
            "redirect_uri": redirect_uri(state),
        }))
        .send()
        .await
        .map_err(internal)?
        .json()
        .await
        .map_err(internal)?;

    let access_token = token
        .access_token
        .ok_or_else(|| AppError::Validation("invalid or expired GitHub code".to_owned()))?;

    state
        .http
        .get(USER_URL)
        .timeout(std::time::Duration::from_secs(10))
        .bearer_auth(access_token)
        .header(USER_AGENT, "auralus-api")
        .header(ACCEPT, "application/vnd.github+json")
        .send()
        .await
        .map_err(internal)?
        .error_for_status()
        .map_err(internal)?
        .json()
        .await
        .map_err(internal)
}

pub async fn callback(
    State(state): State<AppState>,
    jar: CookieJar,
    Query(query): Query<CallbackQuery>,
) -> Result<(CookieJar, Redirect), AppError> {
    let expected_state = jar.get(STATE_COOKIE).map(|c| c.value().to_owned());
    let jar = jar.remove(clear_cookie(&state, STATE_COOKIE));

    let (Some(code), Some(received_state)) = (query.code, query.state) else {
        return Err(AppError::Validation("missing code or state".to_owned()));
    };
    if expected_state.as_deref() != Some(received_state.as_str()) {
        return Err(AppError::Forbidden);
    }

    let github = fetch_github_user(&state, &code).await?;
    let origin = state.config.allowed_origin.clone();

    let existing: Option<i64> = sqlx::query_scalar("SELECT id FROM users WHERE github_id = $1")
        .bind(github.id)
        .fetch_optional(&state.pool)
        .await?;

    if let Some(user_id) = existing {
        let session = create_session(&state.pool, user_id).await?;
        let jar = jar.add(build_cookie(
            &state,
            SESSION_COOKIE,
            session.to_string(),
            Duration::days(i64::from(SESSION_DAYS)),
        ));
        return Ok((jar, Redirect::to(&session_redirect(&origin, session))));
    }

    sqlx::query("DELETE FROM pending_signups WHERE expires_at < now()")
        .execute(&state.pool)
        .await?;

    let pending_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO pending_signups (id, github_id, display_name, avatar_url, expires_at) \
         VALUES ($1, $2, $3, $4, now() + interval '15 minutes')",
    )
    .bind(pending_id)
    .bind(github.id)
    .bind(github.name.unwrap_or(github.login))
    .bind(github.avatar_url)
    .execute(&state.pool)
    .await?;

    let jar = jar.add(build_cookie(
        &state,
        SIGNUP_COOKIE,
        pending_id.to_string(),
        Duration::minutes(15),
    ));
    Ok((jar, Redirect::to(&signup_redirect(&origin, pending_id))))
}

#[derive(Deserialize)]
pub struct SignupBody {
    username: String,
}

#[derive(sqlx::FromRow)]
struct PendingSignup {
    github_id: i64,
    display_name: Option<String>,
    avatar_url: Option<String>,
}

#[derive(Serialize)]
pub struct SignupResponse {
    #[serde(flatten)]
    user: UserResponse,
    session: String,
}

pub async fn signup(
    State(state): State<AppState>,
    headers: HeaderMap,
    jar: CookieJar,
    Json(body): Json<SignupBody>,
) -> Result<(StatusCode, CookieJar, Json<SignupResponse>), AppError> {
    let username = username::validate(&body.username)
        .map_err(|message| AppError::Validation(message.to_owned()))?;

    let pending_id = bearer_uuid(&headers)
        .or_else(|| {
            jar.get(SIGNUP_COOKIE)
                .and_then(|cookie| Uuid::parse_str(cookie.value()).ok())
        })
        .ok_or(AppError::Unauthorized)?;

    let mut tx = state.pool.begin().await?;

    let pending: PendingSignup = sqlx::query_as(
        "SELECT github_id, display_name, avatar_url FROM pending_signups \
         WHERE id = $1 AND expires_at > now() FOR UPDATE",
    )
    .bind(pending_id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::Unauthorized)?;

    let inserted = sqlx::query_as::<_, UserResponse>(
        "INSERT INTO users (github_id, username, display_name, avatar_url) \
         VALUES ($1, $2, $3, $4) \
         RETURNING id, username, display_name, avatar_url, is_public",
    )
    .bind(pending.github_id)
    .bind(&username)
    .bind(&pending.display_name)
    .bind(&pending.avatar_url)
    .fetch_one(&mut *tx)
    .await;

    let user = match inserted {
        Ok(user) => user,
        Err(sqlx::Error::Database(error)) if error.is_unique_violation() => {
            let message = match error.constraint() {
                Some("users_github_id_key") => "this GitHub account is already registered",
                _ => "username already taken",
            };
            return Err(AppError::Validation(message.to_owned()));
        }
        Err(error) => return Err(error.into()),
    };

    sqlx::query("DELETE FROM pending_signups WHERE id = $1")
        .bind(pending_id)
        .execute(&mut *tx)
        .await?;
    let session = create_session(&mut *tx, user.id).await?;
    tx.commit().await?;

    let jar = jar
        .remove(clear_cookie(&state, SIGNUP_COOKIE))
        .add(build_cookie(
            &state,
            SESSION_COOKIE,
            session.to_string(),
            Duration::days(i64::from(SESSION_DAYS)),
        ));
    Ok((
        StatusCode::CREATED,
        jar,
        Json(SignupResponse {
            user,
            session: session.to_string(),
        }),
    ))
}

pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
    jar: CookieJar,
) -> Result<(CookieJar, StatusCode), AppError> {
    if let Some(session_id) = session_id_from_headers(&headers) {
        sqlx::query("DELETE FROM sessions WHERE id = $1")
            .bind(session_id)
            .execute(&state.pool)
            .await?;
    }

    Ok((
        jar.remove(clear_cookie(&state, SESSION_COOKIE)),
        StatusCode::NO_CONTENT,
    ))
}

#[cfg(test)]
mod tests {
    use super::{session_redirect, signup_redirect};
    use uuid::Uuid;

    #[test]
    fn redirects_pass_tokens_in_the_fragment() {
        let token = Uuid::nil();
        assert_eq!(
            session_redirect("https://prod-auralus.vercel.app", token),
            "https://prod-auralus.vercel.app/#session=00000000-0000-0000-0000-000000000000"
        );
        assert_eq!(
            signup_redirect("https://prod-auralus.vercel.app/", token),
            "https://prod-auralus.vercel.app//choose-username#signup=00000000-0000-0000-0000-000000000000"
        );
    }
}
