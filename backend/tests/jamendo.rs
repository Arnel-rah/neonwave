mod common;

use axum::{
    body::Body,
    http::{Response, StatusCode},
};
use common::{request, test_app};
use serde_json::json;
use tower::ServiceExt;

async fn get(pool: sqlx::PgPool, uri: &str) -> Response<Body> {
    test_app(pool)
        .oneshot(request("GET", uri, None, None))
        .await
        .unwrap()
}

#[sqlx::test]
async fn jamendo_tracks_requires_configuration(pool: sqlx::PgPool) {
    let response = get(pool, "/api/v1/discover/jamendo/tracks?q=test").await;
    assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
}

#[sqlx::test]
async fn jamendo_trends_requires_configuration(pool: sqlx::PgPool) {
    let response = get(pool, "/api/v1/discover/jamendo/trends?period=week").await;
    assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
}

#[sqlx::test]
async fn jamendo_cache_roundtrip(pool: sqlx::PgPool) {
    let key = "jamendo:test:roundtrip";
    assert!(
        auralus_api::db::get_cached_json(&pool, key)
            .await
            .unwrap()
            .is_none()
    );

    let payload = json!({ "results": [], "headers": {} });
    auralus_api::db::set_cached_json(&pool, key, &payload, 3600)
        .await
        .unwrap();

    let got = auralus_api::db::get_cached_json(&pool, key)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(got, payload);
}
