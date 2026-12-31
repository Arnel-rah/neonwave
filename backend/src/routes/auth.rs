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
    domain::{email, interop, password, username},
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

fn with_session_cookie(state: &AppState, jar: CookieJar, session: Uuid) -> CookieJar {
    jar.remove(clear_cookie(state, SIGNUP_COOKIE))
        .add(build_cookie(
            state,
            SESSION_COOKIE,
            session.to_string(),
            Duration::days(i64::from(SESSION_DAYS)),
        ))
}

async fn hash_password(password: String) -> Result<String, AppError> {
    tokio::task::spawn_blocking(move || password::hash(&password))
        .await
        .map_err(|error| AppError::Internal(error.to_string()))?
        .map_err(|message| AppError::Internal(message.to_owned()))
}

async fn password_matches(
    password: String,
    encoded_hash: Option<String>,
) -> Result<bool, AppError> {
    tokio::task::spawn_blocking(move || {
        password::verify_with_dummy(&password, encoded_hash.as_deref())
    })
    .await
    .map_err(|error| AppError::Internal(error.to_string()))
}

fn generate_verification_token() -> String {
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}

async fn send_verification_email(state: &AppState, to: &str, token: &str) -> Result<(), AppError> {
    let api_key =
        state
            .config
            .resend_api_key
            .as_deref()
            .ok_or(AppError::IntegrationNotConfigured(
                "email verification is not configured",
            ))?;
    let from = state
        .config
        .email_from
        .as_deref()
        .ok_or(AppError::IntegrationNotConfigured(
            "email verification is not configured",
        ))?;
    let link = format!("{}/verify-email?token={token}", state.config.allowed_origin);
    let html = format!(
        "<p>Verify your email address to finish creating your Auralus account.</p>\
         <p><a href=\"{link}\">Verify email</a></p>\
         <p>This link expires in 24 hours. If you did not create an account, you can ignore this email.</p>"
    );
    let text = format!(
        "Verify your Auralus email address: {link}\n\nThis link expires in 24 hours. If you did not create an account, you can ignore this email."
    );

    let response = state
        .http
        .post(&state.config.resend_api_url)
        .timeout(std::time::Duration::from_secs(10))
        .bearer_auth(api_key)
        .json(&serde_json::json!({
            "from": from,
            "to": [to],
            "subject": "Verify your Auralus email",
            "html": html,
            "text": text,
        }))
        .send()
        .await
        .map_err(|error| {
            tracing::warn!(error = %error, "failed to send verification email");
            AppError::ExternalService("could not send verification email")
        })?;

    if !response.status().is_success() {
        tracing::warn!(status = %response.status(), "resend rejected verification email");
        return Err(AppError::ExternalService(
            "could not send verification email",
        ));
    }

    Ok(())
}

fn is_false(value: &bool) -> bool {
    !*value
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
pub struct AuthResponse {
    #[serde(flatten)]
    user: UserResponse,
    session: String,
}

#[derive(Serialize)]
pub struct RegisterResponse {
    #[serde(flatten)]
    user: UserResponse,
    #[serde(skip_serializing_if = "Option::is_none")]
    session: Option<String>,
    #[serde(skip_serializing_if = "is_false")]
    verification_required: bool,
}

#[derive(Deserialize)]
pub struct RegisterBody {
    username: String,
    email: String,
    password: String,
}

#[derive(Deserialize)]
pub struct EmailLoginBody {
    email: String,
    password: String,
}

#[derive(Deserialize)]
pub struct VerifyEmailBody {
    token: String,
}

#[derive(Serialize)]
pub struct VerifyEmailResponse {
    username: String,
}

#[derive(Deserialize)]
pub struct ResendVerificationBody {
    email: String,
}

#[derive(Serialize)]
pub struct ResendVerificationResponse {
    status: &'static str,
}

#[derive(sqlx::FromRow)]
struct AccountRow {
    id: i64,
    username: String,
    display_name: Option<String>,
    avatar_url: Option<String>,
    is_public: bool,
    imports_private: bool,
    password_hash: Option<String>,
    email_verified: bool,
}

impl AccountRow {
    fn split(self) -> (UserResponse, Option<String>, bool) {
        (
            UserResponse {
                id: self.id,
                username: self.username,
                display_name: self.display_name,
                avatar_url: self.avatar_url,
                is_public: self.is_public,
                imports_private: self.imports_private,
            },
            self.password_hash,
            self.email_verified,
        )
    }
}

pub async fn register(
    State(state): State<AppState>,
    jar: CookieJar,
    Json(body): Json<RegisterBody>,
) -> Result<(StatusCode, CookieJar, Json<RegisterResponse>), AppError> {
    let username = username::validate(&body.username)
        .map_err(|message| AppError::Validation(message.to_owned()))?;
    let email = email::normalize(&body.email)
        .map_err(|message| AppError::Validation(message.to_owned()))?;
    password::validate(&body.password)
        .map_err(|message| AppError::Validation(message.to_owned()))?;
    let password_hash = hash_password(body.password).await?;
    let verification_enabled = state.config.email_verification_enabled;

    let mut tx = state.pool.begin().await?;
    let inserted = sqlx::query_as::<_, UserResponse>(
        "INSERT INTO users (email, password_hash, username, email_verified_at) \
         VALUES ($1, $2, $3, CASE WHEN $4 THEN NULL ELSE now() END) \
         RETURNING id, username, display_name, avatar_url, is_public, imports_private",
    )
    .bind(&email)
    .bind(&password_hash)
    .bind(&username)
    .bind(verification_enabled)
    .fetch_one(&mut *tx)
    .await;

    let user = match inserted {
        Ok(user) => user,
        Err(sqlx::Error::Database(error)) if error.is_unique_violation() => {
            let message = match error.constraint() {
                Some("users_email_key") => "email already registered",
                _ => "username already taken",
            };
            return Err(AppError::Validation(message.to_owned()));
        }
        Err(error) => return Err(error.into()),
    };

    if verification_enabled {
        let token = generate_verification_token();
        let token_hash = interop::hash_token(&token);
        sqlx::query("DELETE FROM email_verification_tokens WHERE expires_at < now()")
            .execute(&mut *tx)
            .await?;
        sqlx::query(
            "INSERT INTO email_verification_tokens (user_id, token_hash, expires_at) \
             VALUES ($1, $2, now() + interval '24 hours')",
        )
        .bind(user.id)
        .bind(&token_hash)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;

        if let Err(error) = send_verification_email(&state, &email, &token).await {
            if let Err(cleanup) = sqlx::query("DELETE FROM users WHERE id = $1")
                .bind(user.id)
                .execute(&state.pool)
                .await
            {
                tracing::warn!(
                    error = %cleanup,
                    user_id = user.id,
                    "failed to clean up user after verification email failure"
                );
            }
            return Err(error);
        }

        return Ok((
            StatusCode::CREATED,
            jar,
            Json(RegisterResponse {
                user,
                session: None,
                verification_required: true,
            }),
        ));
    }

    let session = create_session(&mut *tx, user.id).await?;
    tx.commit().await?;

    let jar = with_session_cookie(&state, jar, session);
    Ok((
        StatusCode::CREATED,
        jar,
        Json(RegisterResponse {
            user,
            session: Some(session.to_string()),
            verification_required: false,
        }),
    ))
}

pub async fn email_login(
    State(state): State<AppState>,
    jar: CookieJar,
    Json(body): Json<EmailLoginBody>,
) -> Result<(CookieJar, Json<AuthResponse>), AppError> {
    if body.password.is_empty() {
        return Err(AppError::Validation("password is required".to_owned()));
    }
    if body.password.chars().count() > password::MAX_PASSWORD_LENGTH {
        return Err(AppError::Validation(
            "password must be at most 128 characters".to_owned(),
        ));
    }
    let email = email::normalize(&body.email)
        .map_err(|message| AppError::Validation(message.to_owned()))?;

    let account = sqlx::query_as::<_, AccountRow>(
        "SELECT id, username, display_name, avatar_url, is_public, imports_private, password_hash, \
                (email_verified_at IS NOT NULL) AS email_verified \
         FROM users WHERE email = $1",
    )
    .bind(&email)
    .fetch_optional(&state.pool)
    .await?;

    let (user, encoded_hash, email_verified) = match account {
        Some(row) => {
            let (user, encoded_hash, email_verified) = row.split();
            (Some(user), encoded_hash, email_verified)
        }
        None => (None, None, false),
    };
    let matches = password_matches(body.password, encoded_hash).await?;
    let (Some(user), true) = (user, matches) else {
        return Err(AppError::InvalidCredentials);
    };
    if state.config.email_verification_enabled && !email_verified {
        return Err(AppError::EmailNotVerified);
    }

    let session = create_session(&state.pool, user.id).await?;
    let jar = with_session_cookie(&state, jar, session);
    Ok((
        jar,
        Json(AuthResponse {
            user,
            session: session.to_string(),
        }),
    ))
}

pub async fn verify_email(
    State(state): State<AppState>,
    Json(body): Json<VerifyEmailBody>,
) -> Result<Json<VerifyEmailResponse>, AppError> {
    let token = body.token.trim();
    if token.is_empty() || token.len() > 128 {
        return Err(AppError::Validation(
            "invalid or expired verification token".to_owned(),
        ));
    }
    let token_hash = interop::hash_token(token);

    let mut tx = state.pool.begin().await?;
    let row: Option<(i64, String)> = sqlx::query_as(
        "SELECT u.id, u.username \
         FROM email_verification_tokens t \
         JOIN users u ON u.id = t.user_id \
         WHERE t.token_hash = $1 AND t.expires_at > now() \
         FOR UPDATE OF t",
    )
    .bind(&token_hash)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((user_id, username)) = row else {
        return Err(AppError::Validation(
            "invalid or expired verification token".to_owned(),
        ));
    };

    sqlx::query(
        "UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1",
    )
    .bind(user_id)
    .execute(&mut *tx)
    .await?;
    sqlx::query("DELETE FROM email_verification_tokens WHERE user_id = $1")
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    Ok(Json(VerifyEmailResponse { username }))
}

pub async fn resend_verification(
    State(state): State<AppState>,
    Json(body): Json<ResendVerificationBody>,
) -> Result<(StatusCode, Json<ResendVerificationResponse>), AppError> {
    if !state.config.email_verification_enabled {
        return Err(AppError::IntegrationNotConfigured(
            "email verification is not enabled",
        ));
    }
    let email = email::normalize(&body.email)
        .map_err(|message| AppError::Validation(message.to_owned()))?;

    let account: Option<(i64, bool)> = sqlx::query_as(
        "SELECT id, (email_verified_at IS NOT NULL) \
         FROM users WHERE email = $1",
    )
    .bind(&email)
    .fetch_optional(&state.pool)
    .await?;

    let Some((user_id, verified)) = account else {
        return Ok((
            StatusCode::ACCEPTED,
            Json(ResendVerificationResponse { status: "sent" }),
        ));
    };
    if verified {
        return Ok((
            StatusCode::ACCEPTED,
            Json(ResendVerificationResponse { status: "sent" }),
        ));
    }

    let recently_sent: bool = sqlx::query_scalar(
        "SELECT EXISTS(\
             SELECT 1 FROM email_verification_tokens \
             WHERE user_id = $1 AND created_at > now() - interval '60 seconds'\
         )",
    )
    .bind(user_id)
    .fetch_one(&state.pool)
    .await?;
    if recently_sent {
        return Ok((
            StatusCode::ACCEPTED,
            Json(ResendVerificationResponse { status: "sent" }),
        ));
    }

    let token = generate_verification_token();
    let token_hash = interop::hash_token(&token);
    let mut tx = state.pool.begin().await?;
    sqlx::query("DELETE FROM email_verification_tokens WHERE user_id = $1 OR expires_at < now()")
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO email_verification_tokens (user_id, token_hash, expires_at) \
         VALUES ($1, $2, now() + interval '24 hours')",
    )
    .bind(user_id)
    .bind(&token_hash)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;

    if let Err(error) = send_verification_email(&state, &email, &token).await {
        let _ = sqlx::query("DELETE FROM email_verification_tokens WHERE token_hash = $1")
            .bind(&token_hash)
            .execute(&state.pool)
            .await;
        return Err(error);
    }

    Ok((
        StatusCode::ACCEPTED,
        Json(ResendVerificationResponse { status: "sent" }),
    ))
}

pub async fn signup(
    State(state): State<AppState>,
    headers: HeaderMap,
    jar: CookieJar,
    Json(body): Json<SignupBody>,
) -> Result<(StatusCode, CookieJar, Json<AuthResponse>), AppError> {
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
         RETURNING id, username, display_name, avatar_url, is_public, imports_private",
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

    let jar = with_session_cookie(&state, jar, session);
    Ok((
        StatusCode::CREATED,
        jar,
        Json(AuthResponse {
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
