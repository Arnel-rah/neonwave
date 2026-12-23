mod common;

use auralus_api::auth;
use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use common::{body_json, request, seed_user, test_app, test_app_with_secure_cookie};
use sqlx::PgPool;
use tower::ServiceExt;
use uuid::Uuid;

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
    let session_cookie = cookies
        .iter()
        .find(|c| c.starts_with("auralus_session="))
        .expect("session cookie");
    assert!(session_cookie.contains("SameSite=Lax"));
    assert!(!session_cookie.contains("Secure"));
    let body = body_json(response).await;
    assert_eq!(body["username"], "nel");
    assert!(Uuid::parse_str(body["session"].as_str().unwrap()).is_ok());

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
async fn cors_normalizes_trailing_slash_in_allowed_origin(pool: PgPool) {
    let preflight = Request::builder()
        .method("OPTIONS")
        .uri("/api/v1/me")
        .header("origin", "http://localhost:1420")
        .header("access-control-request-method", "GET")
        .header(
            "access-control-request-headers",
            "authorization, content-type, range",
        )
        .body(Body::empty())
        .unwrap();

    let response = common::test_app_with_origin(pool, "http://localhost:1420/")
        .oneshot(preflight)
        .await
        .unwrap();
    assert_eq!(
        response.headers()["access-control-allow-origin"],
        "http://localhost:1420"
    );
    assert_eq!(
        response.headers()["access-control-allow-credentials"],
        "true"
    );
    let allowed_headers = response.headers()["access-control-allow-headers"]
        .to_str()
        .unwrap();
    assert!(allowed_headers.contains("authorization"));
    assert!(allowed_headers.contains("content-type"));
    assert!(allowed_headers.contains("range"));
    assert!(allowed_headers.contains("if-range"));
}

#[sqlx::test]
async fn livez_answers_without_touching_the_database(pool: PgPool) {
    let response = test_app(pool)
        .oneshot(request("GET", "/livez", None, None))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::OK);
}

#[sqlx::test]
async fn me_accepts_a_bearer_session_without_a_cookie(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let session = auth::create_session(&pool, user_id).await.unwrap();

    let request = Request::builder()
        .method("GET")
        .uri("/api/v1/me")
        .header("authorization", format!("Bearer {session}"))
        .body(Body::empty())
        .unwrap();
    let response = test_app(pool).oneshot(request).await.unwrap();

    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["username"], "nel");
}

#[sqlx::test]
async fn signup_accepts_the_pending_token_as_bearer_and_returns_a_session(pool: PgPool) {
    let pending = seed_pending(&pool, 42).await;

    let request = Request::builder()
        .method("POST")
        .uri("/api/v1/auth/signup")
        .header("authorization", format!("Bearer {pending}"))
        .header("content-type", "application/json")
        .body(Body::from(r#"{"username":"nel"}"#))
        .unwrap();
    let response = test_app(pool.clone()).oneshot(request).await.unwrap();

    assert_eq!(response.status(), StatusCode::CREATED);
    let body = body_json(response).await;
    let session = body["session"].as_str().expect("session token").to_owned();
    assert_eq!(body["username"], "nel");

    let request = Request::builder()
        .method("GET")
        .uri("/api/v1/me")
        .header("authorization", format!("Bearer {session}"))
        .body(Body::empty())
        .unwrap();
    let me = test_app(pool).oneshot(request).await.unwrap();
    assert_eq!(me.status(), StatusCode::OK);
}

#[sqlx::test]
async fn logout_with_a_bearer_token_invalidates_the_session(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let session = auth::create_session(&pool, user_id).await.unwrap();

    let request = Request::builder()
        .method("POST")
        .uri("/api/v1/auth/logout")
        .header("authorization", format!("Bearer {session}"))
        .body(Body::empty())
        .unwrap();
    let response = test_app(pool.clone()).oneshot(request).await.unwrap();
    assert_eq!(response.status(), StatusCode::NO_CONTENT);

    let request = Request::builder()
        .method("GET")
        .uri("/api/v1/me")
        .header("authorization", format!("Bearer {session}"))
        .body(Body::empty())
        .unwrap();
    let response = test_app(pool).oneshot(request).await.unwrap();
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn secure_sessions_use_same_site_none_and_secure(pool: PgPool) {
    let pending = seed_pending(&pool, 42).await;

    let response = test_app_with_secure_cookie(pool)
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
    let session_cookie = cookies
        .iter()
        .find(|c| c.starts_with("auralus_session="))
        .expect("session cookie");
    assert!(session_cookie.contains("SameSite=None"));
    assert!(session_cookie.contains("Secure"));
}
