use auralus_api::{auth, build_app, config::Config, state::AppState};
use axum::{
    Router,
    body::{Body, to_bytes},
    http::{HeaderValue, Request, Response, StatusCode},
};
use sqlx::PgPool;
use tower::ServiceExt;
use uuid::Uuid;

fn test_app(pool: PgPool) -> Router {
    let config = Config {
        database_url: String::new(),
        allowed_origin: "http://localhost:1420".to_owned(),
        host: "127.0.0.1".parse().unwrap(),
        port: 0,
        github_client_id: "test".to_owned(),
        github_client_secret: "test".to_owned(),
        api_base_url: "http://localhost:8080".to_owned(),
        cookie_secure: false,
    };
    let state = AppState::new(pool, config).unwrap();
    build_app(state, HeaderValue::from_static("http://localhost:1420"))
}

fn request(method: &str, uri: &str, cookie: Option<String>, json: Option<&str>) -> Request<Body> {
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

async fn body_json(response: Response<Body>) -> serde_json::Value {
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    serde_json::from_slice(&bytes).unwrap()
}

async fn seed_user(pool: &PgPool, github_id: i64, username: &str) -> i64 {
    sqlx::query_scalar("INSERT INTO users (github_id, username) VALUES ($1, $2) RETURNING id")
        .bind(github_id)
        .bind(username)
        .fetch_one(pool)
        .await
        .unwrap()
}

async fn seed_pending(pool: &PgPool, github_id: i64) -> Uuid {
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO pending_signups (id, github_id, display_name, expires_at) \
         VALUES ($1, $2, 'Test', now() + interval '15 minutes')",
    )
    .bind(id)
    .bind(github_id)
    .execute(pool)
    .await
    .unwrap();
    id
}

#[sqlx::test]
async fn healthz_returns_ok(pool: PgPool) {
    let response = test_app(pool)
        .oneshot(request("GET", "/healthz", None, None))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["status"], "ok");
}

#[sqlx::test]
async fn me_without_cookie_is_unauthorized(pool: PgPool) {
    let response = test_app(pool)
        .oneshot(request("GET", "/api/v1/me", None, None))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(body_json(response).await["error"]["code"], "unauthorized");
}

#[sqlx::test]
async fn me_with_valid_session_returns_profile(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let session = auth::create_session(&pool, user_id).await.unwrap();

    let response = test_app(pool)
        .oneshot(request(
            "GET",
            "/api/v1/me",
            Some(format!("{}={session}", auth::SESSION_COOKIE)),
            None,
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["username"], "nel");
}

#[sqlx::test]
async fn me_with_expired_session_is_unauthorized(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let session = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, now() - interval '1 day')",
    )
    .bind(session)
    .bind(user_id)
    .execute(&pool)
    .await
    .unwrap();

    let response = test_app(pool)
        .oneshot(request(
            "GET",
            "/api/v1/me",
            Some(format!("{}={session}", auth::SESSION_COOKIE)),
            None,
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn signup_creates_account_and_session(pool: PgPool) {
    let pending = seed_pending(&pool, 42).await;

    let response = test_app(pool.clone())
        .oneshot(request(
            "POST",
            "/api/v1/auth/signup",
            Some(format!("{}={pending}", auth::SIGNUP_COOKIE)),
            Some(r#"{"username":"nel"}"#),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::CREATED);
    let cookies: Vec<_> = response
        .headers()
        .get_all("set-cookie")
        .iter()
        .map(|v| v.to_str().unwrap().to_owned())
        .collect();
    assert!(cookies.iter().any(|c| c.starts_with("auralus_session=")));
    assert_eq!(body_json(response).await["username"], "nel");

    let users: i64 = sqlx::query_scalar("SELECT count(*) FROM users")
        .fetch_one(&pool)
        .await
        .unwrap();
    let pendings: i64 = sqlx::query_scalar("SELECT count(*) FROM pending_signups")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!((users, pendings), (1, 0));
}

#[sqlx::test]
async fn signup_rejects_taken_and_invalid_usernames(pool: PgPool) {
    seed_user(&pool, 1, "nel").await;
    let pending = seed_pending(&pool, 42).await;
    let cookie = format!("{}={pending}", auth::SIGNUP_COOKIE);

    for username in ["nel", "Bad Name", "admin"] {
        let body = format!(r#"{{"username":"{username}"}}"#);
        let response = test_app(pool.clone())
            .oneshot(request(
                "POST",
                "/api/v1/auth/signup",
                Some(cookie.clone()),
                Some(&body),
            ))
            .await
            .unwrap();

        assert_eq!(
            response.status(),
            StatusCode::UNPROCESSABLE_ENTITY,
            "{username} should be rejected"
        );
    }
}

#[sqlx::test]
async fn signup_without_cookie_is_unauthorized(pool: PgPool) {
    let response = test_app(pool)
        .oneshot(request(
            "POST",
            "/api/v1/auth/signup",
            None,
            Some(r#"{"username":"nel"}"#),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn logout_invalidates_the_session(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let session = auth::create_session(&pool, user_id).await.unwrap();
    let cookie = format!("{}={session}", auth::SESSION_COOKIE);

    let response = test_app(pool.clone())
        .oneshot(request(
            "POST",
            "/api/v1/auth/logout",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::NO_CONTENT);

    let response = test_app(pool)
        .oneshot(request("GET", "/api/v1/me", Some(cookie), None))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn delete_me_removes_user_and_sessions(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let session = auth::create_session(&pool, user_id).await.unwrap();

    let response = test_app(pool.clone())
        .oneshot(request(
            "DELETE",
            "/api/v1/me",
            Some(format!("{}={session}", auth::SESSION_COOKIE)),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::NO_CONTENT);

    let users: i64 = sqlx::query_scalar("SELECT count(*) FROM users")
        .fetch_one(&pool)
        .await
        .unwrap();
    let sessions: i64 = sqlx::query_scalar("SELECT count(*) FROM sessions")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!((users, sessions), (0, 0));
}

#[sqlx::test]
async fn preflight_allows_only_the_configured_origin(pool: PgPool) {
    let preflight = |origin: &str| {
        Request::builder()
            .method("OPTIONS")
            .uri("/api/v1/me")
            .header("origin", origin)
            .header("access-control-request-method", "POST")
            .body(Body::empty())
            .unwrap()
    };

    let allowed = test_app(pool.clone())
        .oneshot(preflight("http://localhost:1420"))
        .await
        .unwrap();
    assert_eq!(
        allowed.headers()["access-control-allow-origin"],
        "http://localhost:1420"
    );

    let denied = test_app(pool)
        .oneshot(preflight("http://evil.example"))
        .await
        .unwrap();

    if let Some(value) = denied.headers().get("access-control-allow-origin") {
        assert_eq!(*value, "http://localhost:1420");
    }
}

#[sqlx::test]
async fn livez_answers_without_touching_the_database(pool: PgPool) {
    let response = test_app(pool)
        .oneshot(request("GET", "/livez", None, None))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::OK);
}
