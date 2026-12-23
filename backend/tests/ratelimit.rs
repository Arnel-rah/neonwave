mod common;

use axum::{
    body::Body,
    http::{Request, StatusCode, header},
};
use common::{body_json, request, seed_user, session_cookie, test_app};
use sqlx::PgPool;
use tower::ServiceExt;
use uuid::Uuid;

fn request_from(method: &str, uri: &str, forwarded_for: &str) -> Request<Body> {
    Request::builder()
        .method(method)
        .uri(uri)
        .header("x-forwarded-for", forwarded_for)
        .body(Body::empty())
        .unwrap()
}

fn forged_session_request(forwarded_for: &str) -> Request<Body> {
    Request::builder()
        .method("GET")
        .uri("/api/v1/me")
        .header("cookie", format!("auralus_session={}", Uuid::new_v4()))
        .header("x-forwarded-for", forwarded_for)
        .body(Body::empty())
        .unwrap()
}

#[sqlx::test]
async fn sixty_requests_per_minute_are_allowed_then_rejected(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;
    let app = test_app(pool);

    for index in 0..60 {
        let response = app
            .clone()
            .oneshot(request("GET", "/api/v1/me", Some(cookie.clone()), None))
            .await
            .unwrap();
        assert_eq!(
            response.status(),
            StatusCode::OK,
            "request {index} should be allowed"
        );
        assert_eq!(response.headers()["x-ratelimit-limit"], "60");
    }

    let response = app
        .clone()
        .oneshot(request("GET", "/api/v1/me", Some(cookie), None))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(response.headers()["x-ratelimit-limit"], "60");
    assert_eq!(response.headers()["x-ratelimit-remaining"], "0");
    let retry_after: u64 = response.headers()[header::RETRY_AFTER]
        .to_str()
        .unwrap()
        .parse()
        .unwrap();
    assert!((1..=60).contains(&retry_after));
    assert_eq!(body_json(response).await["error"]["code"], "rate_limited");

    let health = app
        .oneshot(request("GET", "/livez", None, None))
        .await
        .unwrap();
    assert_eq!(health.status(), StatusCode::OK);
}

#[sqlx::test]
async fn anonymous_clients_are_limited_per_forwarded_ip(pool: PgPool) {
    let app = test_app(pool);

    for _ in 0..60 {
        let response = app
            .clone()
            .oneshot(request_from("GET", "/api/v1/me", "203.0.113.1"))
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    let limited = app
        .clone()
        .oneshot(request_from("GET", "/api/v1/me", "203.0.113.1"))
        .await
        .unwrap();
    assert_eq!(limited.status(), StatusCode::TOO_MANY_REQUESTS);

    let other = app
        .oneshot(request_from("GET", "/api/v1/me", "203.0.113.2"))
        .await
        .unwrap();
    assert_eq!(other.status(), StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn audio_stream_route_is_not_rate_limited(pool: PgPool) {
    let app = test_app(pool);

    for _ in 0..60 {
        let response = app
            .clone()
            .oneshot(request_from("GET", "/api/v1/me", "203.0.113.9"))
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    let limited = app
        .clone()
        .oneshot(request_from("GET", "/api/v1/me", "203.0.113.9"))
        .await
        .unwrap();
    assert_eq!(limited.status(), StatusCode::TOO_MANY_REQUESTS);

    let audio = app
        .oneshot(request_from(
            "GET",
            "/api/v1/discover/jamendo/audio/1",
            "203.0.113.9",
        ))
        .await
        .unwrap();
    assert_eq!(audio.status(), StatusCode::INTERNAL_SERVER_ERROR);
    assert!(audio.headers().get("x-ratelimit-limit").is_none());
}

#[sqlx::test]
async fn forged_session_cookies_cannot_bypass_the_limit(pool: PgPool) {
    let app = test_app(pool);

    for _ in 0..60 {
        let response = app
            .clone()
            .oneshot(forged_session_request("198.51.100.7"))
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    let limited = app
        .oneshot(forged_session_request("198.51.100.7"))
        .await
        .unwrap();
    assert_eq!(limited.status(), StatusCode::TOO_MANY_REQUESTS);
}
