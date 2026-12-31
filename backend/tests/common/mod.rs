#![allow(dead_code)]

use auralus_api::{auth, build_app, config::Config, state::AppState};
use axum::{
    Router,
    body::{Body, to_bytes},
    http::{HeaderValue, Request, Response},
};
use sqlx::PgPool;

pub fn test_app_with_config(pool: PgPool, origin: &str, cookie_secure: bool) -> Router {
    test_app_with_lastfm(
        pool,
        origin,
        cookie_secure,
        None,
        "https://ws.audioscrobbler.com/2.0/",
    )
}

pub fn test_app_with_lastfm(
    pool: PgPool,
    origin: &str,
    cookie_secure: bool,
    lastfm_api_key: Option<&str>,
    lastfm_api_url: &str,
) -> Router {
    let config = Config {
        database_url: String::new(),
        allowed_origin: origin.to_owned(),
        host: "127.0.0.1".parse().unwrap(),
        port: 0,
        github_client_id: "test".to_owned(),
        github_client_secret: "test".to_owned(),
        jamendo_client_id: None,
        lastfm_api_key: lastfm_api_key.map(str::to_owned),
        lastfm_api_url: lastfm_api_url.to_owned(),
        api_base_url: "http://localhost:8080".to_owned(),
        cookie_secure,
        ytdlp_enabled: false,
        ytdlp_path: "yt-dlp".to_owned(),
        ytdlp_timeout_seconds: 20,
        ytdlp_max_concurrency: 2,
        email_verification_enabled: false,
        resend_api_key: None,
        email_from: None,
        resend_api_url: "https://api.resend.com/emails".to_owned(),
    };
    let state = AppState::new(pool, config).unwrap();
    build_app(state, HeaderValue::from_str(origin).unwrap())
}

pub fn test_app_with_ytdlp(pool: PgPool, ytdlp_path: &str) -> Router {
    let config = Config {
        database_url: String::new(),
        allowed_origin: "http://localhost:1420".to_owned(),
        host: "127.0.0.1".parse().unwrap(),
        port: 0,
        github_client_id: "test".to_owned(),
        github_client_secret: "test".to_owned(),
        jamendo_client_id: None,
        lastfm_api_key: None,
        lastfm_api_url: "https://ws.audioscrobbler.com/2.0/".to_owned(),
        api_base_url: "http://localhost:8080".to_owned(),
        cookie_secure: false,
        ytdlp_enabled: true,
        ytdlp_path: ytdlp_path.to_owned(),
        ytdlp_timeout_seconds: 5,
        ytdlp_max_concurrency: 1,
        email_verification_enabled: false,
        resend_api_key: None,
        email_from: None,
        resend_api_url: "https://api.resend.com/emails".to_owned(),
    };
    let state = AppState::new(pool, config).unwrap();
    build_app(
        state,
        HeaderValue::from_str("http://localhost:1420").unwrap(),
    )
}

pub fn test_app_with_email_verification(
    pool: PgPool,
    resend_api_url: &str,
    resend_api_key: &str,
    email_from: &str,
) -> Router {
    let origin = "http://localhost:1420";
    let config = Config {
        database_url: String::new(),
        allowed_origin: origin.to_owned(),
        host: "127.0.0.1".parse().unwrap(),
        port: 0,
        github_client_id: "test".to_owned(),
        github_client_secret: "test".to_owned(),
        jamendo_client_id: None,
        lastfm_api_key: None,
        lastfm_api_url: "https://ws.audioscrobbler.com/2.0/".to_owned(),
        api_base_url: "http://localhost:8080".to_owned(),
        cookie_secure: false,
        ytdlp_enabled: false,
        ytdlp_path: "yt-dlp".to_owned(),
        ytdlp_timeout_seconds: 20,
        ytdlp_max_concurrency: 2,
        email_verification_enabled: true,
        resend_api_key: Some(resend_api_key.to_owned()),
        email_from: Some(email_from.to_owned()),
        resend_api_url: resend_api_url.to_owned(),
    };
    let state = AppState::new(pool, config).unwrap();
    build_app(state, HeaderValue::from_str(origin).unwrap())
}

pub fn test_app_with_origin(pool: PgPool, origin: &str) -> Router {
    test_app_with_config(pool, origin, false)
}

pub fn test_app_with_secure_cookie(pool: PgPool) -> Router {
    test_app_with_config(pool, "http://localhost:1420", true)
}

pub fn test_app(pool: PgPool) -> Router {
    test_app_with_origin(pool, "http://localhost:1420")
}

pub fn request(
    method: &str,
    uri: &str,
    cookie: Option<String>,
    json: Option<&str>,
) -> Request<Body> {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(cookie) = cookie {
        builder = builder.header("cookie", cookie);
    }
    match json {
        Some(body) => builder
            .header("content-type", "application/json")
            .body(Body::from(body.to_owned()))
            .unwrap(),
        None => builder.body(Body::empty()).unwrap(),
    }
}

pub async fn body_json(response: Response<Body>) -> serde_json::Value {
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    serde_json::from_slice(&bytes).unwrap()
}

pub async fn seed_user(pool: &PgPool, github_id: i64, username: &str) -> i64 {
    sqlx::query_scalar("INSERT INTO users (github_id, username) VALUES ($1, $2) RETURNING id")
        .bind(github_id)
        .bind(username)
        .fetch_one(pool)
        .await
        .unwrap()
}

pub async fn session_cookie(pool: &PgPool, user_id: i64) -> String {
    let session = auth::create_session(pool, user_id).await.unwrap();
    format!("{}={session}", auth::SESSION_COOKIE)
}
