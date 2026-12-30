mod common;

use axum::{
    body::Body,
    http::{Response, StatusCode},
};
use common::{body_json, request, seed_user, session_cookie, test_app};
use sqlx::PgPool;
use tower::ServiceExt;

const YOUTUBE_TRACK: &str = r#"{"title":"Never Gonna Give You Up","artist":"Rick Astley","subtitle":null,"album":"","year":null,"duration_s":213,"cover_url":"https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg","source":"youtube","external_id":"dQw4w9WgXcQ"}"#;
const CATALOG_TRACK: &str = r#"{"title":"Never Gonna Give You Up","artist":"Rick Astley","subtitle":null,"album":"","year":null,"duration_s":213,"cover_url":null}"#;

async fn call(
    pool: &PgPool,
    method: &str,
    uri: &str,
    cookie: Option<String>,
    json: Option<&str>,
) -> Response<Body> {
    test_app(pool.clone())
        .oneshot(request(method, uri, cookie, json))
        .await
        .unwrap()
}

#[sqlx::test]
async fn favorites_and_playlists_preserve_youtube_identity(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;

    let catalog = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie.clone()),
        Some(&format!(r#"{{"track":{CATALOG_TRACK}}}"#)),
    )
    .await;
    assert_eq!(catalog.status(), StatusCode::CREATED);
    let catalog_track_id = body_json(catalog).await["track_id"].as_i64().unwrap();

    let first = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie.clone()),
        Some(&format!(r#"{{"track":{YOUTUBE_TRACK}}}"#)),
    )
    .await;
    assert_eq!(first.status(), StatusCode::CREATED);
    let youtube_track_id = body_json(first).await["track_id"].as_i64().unwrap();
    assert_ne!(youtube_track_id, catalog_track_id);

    let second = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie.clone()),
        Some(&format!(r#"{{"track":{YOUTUBE_TRACK}}}"#)),
    )
    .await;
    assert_eq!(second.status(), StatusCode::OK);
    assert_eq!(
        body_json(second).await["track_id"].as_i64(),
        Some(youtube_track_id)
    );

    let favorites = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/favorites",
            Some(cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    let items = favorites["items"].as_array().unwrap();
    assert_eq!(items.len(), 2);
    assert!(
        items
            .iter()
            .any(|item| item["source"] == "youtube" && item["external_id"] == "dQw4w9WgXcQ")
    );
    assert!(
        items
            .iter()
            .any(|item| item["source"] == "catalog" && item["external_id"].is_null())
    );

    let playlist = call(
        &pool,
        "POST",
        "/api/v1/playlists",
        Some(cookie.clone()),
        Some(r#"{"name":"YouTube mix"}"#),
    )
    .await;
    assert_eq!(playlist.status(), StatusCode::CREATED);
    let playlist_id = body_json(playlist).await["id"].as_i64().unwrap();

    let added = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{playlist_id}/tracks"),
        Some(cookie),
        Some(&format!(r#"{{"track":{YOUTUBE_TRACK}}}"#)),
    )
    .await;
    assert_eq!(added.status(), StatusCode::CREATED);
    assert_eq!(
        body_json(added).await["track_id"].as_i64(),
        Some(youtube_track_id)
    );

    let detail = body_json(
        call(
            &pool,
            "GET",
            &format!("/api/v1/playlists/{playlist_id}"),
            None,
            None,
        )
        .await,
    )
    .await;
    assert_eq!(detail["tracks"][0]["source"], "youtube");
    assert_eq!(detail["tracks"][0]["external_id"], "dQw4w9WgXcQ");
}

#[sqlx::test]
async fn youtube_tracks_require_a_valid_external_id(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;

    let invalid = r#"{"track":{"title":"Bad","artist":"Nobody","album":"","duration_s":100,"cover_url":null,"source":"youtube","external_id":"nope"}}"#;
    let response = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie.clone()),
        Some(invalid),
    )
    .await;
    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let missing = r#"{"track":{"title":"Bad","artist":"Nobody","album":"","duration_s":100,"cover_url":null,"source":"youtube"}}"#;
    let response = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie.clone()),
        Some(missing),
    )
    .await;
    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let catalog_with_id = r#"{"track":{"title":"Bad","artist":"Nobody","album":"","duration_s":100,"cover_url":null,"external_id":"dQw4w9WgXcQ"}}"#;
    let response = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie),
        Some(catalog_with_id),
    )
    .await;
    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
}
