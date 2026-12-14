mod common;

use axum::http::StatusCode;
use common::{body_json, request, seed_user, session_cookie, test_app};
use sqlx::PgPool;
use tower::ServiceExt;

const TRACK: &str = r#"{"title":"Medicine","artist":"Bring Me The Horizon","album":"amo","duration_s":200,"cover_url":"https://example.com/cover.jpg"}"#;

fn scrobble(listened_s: i32) -> String {
    format!(r#"{{"track":{TRACK},"played_at":"2026-12-10T09:14:03Z","listened_s":{listened_s}}}"#)
}

async fn count(pool: &PgPool, table: &str) -> i64 {
    sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
        .fetch_one(pool)
        .await
        .unwrap()
}

#[sqlx::test]
async fn a_valid_listen_is_recorded_exactly_once(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;

    let mut statuses = Vec::new();
    let mut ids = Vec::new();
    for _ in 0..5 {
        let response = test_app(pool.clone())
            .oneshot(request(
                "POST",
                "/api/v1/scrobbles",
                Some(cookie.clone()),
                Some(&scrobble(100)),
            ))
            .await
            .unwrap();
        statuses.push(response.status());
        ids.push(body_json(response).await["id"].as_i64().unwrap());
    }

    assert_eq!(statuses[0], StatusCode::CREATED);
    assert!(statuses[1..].iter().all(|status| *status == StatusCode::OK));
    assert!(ids.iter().all(|id| *id == ids[0]));
    assert_eq!(count(&pool, "scrobbles").await, 1);
    assert_eq!(count(&pool, "tracks").await, 1);
}

#[sqlx::test]
async fn listening_less_than_half_is_rejected(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;

    let response = test_app(pool.clone())
        .oneshot(request(
            "POST",
            "/api/v1/scrobbles",
            Some(cookie),
            Some(&scrobble(99)),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        body_json(response).await["error"]["code"],
        "scrobble_too_short"
    );
    assert_eq!(count(&pool, "scrobbles").await, 0);
}

#[sqlx::test]
async fn tracks_of_twenty_seconds_never_count(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;
    let body = r#"{"track":{"title":"Jingle","artist":"Nel","duration_s":20},"played_at":"2026-12-10T09:14:03Z","listened_s":20}"#;

    let response = test_app(pool.clone())
        .oneshot(request(
            "POST",
            "/api/v1/scrobbles",
            Some(cookie),
            Some(body),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(count(&pool, "scrobbles").await, 0);
}

#[sqlx::test]
async fn listened_time_beyond_the_duration_is_rejected(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;

    let response = test_app(pool.clone())
        .oneshot(request(
            "POST",
            "/api/v1/scrobbles",
            Some(cookie),
            Some(&scrobble(206)),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        body_json(response).await["error"]["code"],
        "validation_failed"
    );
}

#[sqlx::test]
async fn insecure_cover_urls_are_rejected(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;
    let body = r#"{"track":{"title":"Medicine","artist":"BMTH","duration_s":200,"cover_url":"http://example.com/c.jpg"},"played_at":"2026-12-10T09:14:03Z","listened_s":100}"#;

    let response = test_app(pool)
        .oneshot(request(
            "POST",
            "/api/v1/scrobbles",
            Some(cookie),
            Some(body),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn a_malformed_body_uses_the_error_format(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;

    let response = test_app(pool)
        .oneshot(request(
            "POST",
            "/api/v1/scrobbles",
            Some(cookie),
            Some(r#"{"nope":1}"#),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        body_json(response).await["error"]["code"],
        "validation_failed"
    );
}

#[sqlx::test]
async fn scrobbling_requires_authentication(pool: PgPool) {
    let response = test_app(pool)
        .oneshot(request(
            "POST",
            "/api/v1/scrobbles",
            None,
            Some(&scrobble(100)),
        ))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn now_playing_can_be_set_replaced_and_cleared(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, user_id).await;
    let body = format!(r#"{{"track":{TRACK}}}"#);

    for _ in 0..2 {
        let response = test_app(pool.clone())
            .oneshot(request(
                "PUT",
                "/api/v1/now-playing",
                Some(cookie.clone()),
                Some(&body),
            ))
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::NO_CONTENT);
    }
    assert_eq!(count(&pool, "now_playing").await, 1);

    let response = test_app(pool.clone())
        .oneshot(request("DELETE", "/api/v1/now-playing", Some(cookie), None))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::NO_CONTENT);
    assert_eq!(count(&pool, "now_playing").await, 0);
}
