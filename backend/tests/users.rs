mod common;

use axum::{
    body::Body,
    http::{Response, StatusCode},
};
use chrono::{Datelike, Utc};
use common::{body_json, request, seed_user, session_cookie, test_app};
use sqlx::PgPool;
use tower::ServiceExt;

async fn get(pool: &PgPool, uri: &str, cookie: Option<String>) -> Response<Body> {
    test_app(pool.clone())
        .oneshot(request("GET", uri, cookie, None))
        .await
        .unwrap()
}

async fn seed_scrobbles(pool: &PgPool, user_id: i64, count: i32) {
    sqlx::query(
        "WITH t AS ( \
           INSERT INTO tracks (title, artist, album, duration_s) \
           VALUES ('Song', 'Artist', 'Album', 200) \
           ON CONFLICT (title, artist, album) WHERE source = 'catalog' DO UPDATE SET duration_s = tracks.duration_s \
           RETURNING id) \
         INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         SELECT $1::bigint, t.id, now() - make_interval(mins => g), 100 \
         FROM t, generate_series(1, $2::int) AS g",
    )
    .bind(user_id)
    .bind(count)
    .execute(pool)
    .await
    .unwrap();
}

#[sqlx::test]
async fn the_profile_is_public_and_case_insensitive(pool: PgPool) {
    seed_user(&pool, 1, "nel").await;

    let response = get(&pool, "/api/v1/users/NEL", None).await;

    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["username"], "nel");
}

#[sqlx::test]
async fn an_unknown_user_is_not_found(pool: PgPool) {
    let response = get(&pool, "/api/v1/users/ghost/recent", None).await;

    assert_eq!(response.status(), StatusCode::NOT_FOUND);
    assert_eq!(body_json(response).await["error"]["code"], "not_found");
}

#[sqlx::test]
async fn recent_listens_are_paginated_with_a_cursor(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    seed_scrobbles(&pool, user_id, 5).await;

    let mut seen = Vec::new();
    let mut pages = 0;
    let mut uri = "/api/v1/users/nel/recent?limit=2".to_owned();
    loop {
        let body = body_json(get(&pool, &uri, None).await).await;
        for item in body["items"].as_array().unwrap() {
            seen.push(item["id"].as_i64().unwrap());
        }
        pages += 1;
        match body["next_cursor"].as_str() {
            Some(cursor) => uri = format!("/api/v1/users/nel/recent?limit=2&before={cursor}"),
            None => break,
        }
    }

    assert_eq!(pages, 3);
    seen.sort_unstable();
    seen.dedup();
    assert_eq!(seen.len(), 5);
}

#[sqlx::test]
async fn an_invalid_cursor_is_rejected(pool: PgPool) {
    seed_user(&pool, 1, "nel").await;

    let response = get(&pool, "/api/v1/users/nel/recent?before=garbage", None).await;

    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn a_private_profile_is_only_visible_to_its_owner(pool: PgPool) {
    let owner = seed_user(&pool, 1, "nel").await;
    let other = seed_user(&pool, 2, "yumei").await;
    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(owner)
        .execute(&pool)
        .await
        .unwrap();
    let uri = "/api/v1/users/nel/recent";

    assert_eq!(get(&pool, uri, None).await.status(), StatusCode::FORBIDDEN);

    let other_cookie = session_cookie(&pool, other).await;
    assert_eq!(
        get(&pool, uri, Some(other_cookie)).await.status(),
        StatusCode::FORBIDDEN
    );

    let owner_cookie = session_cookie(&pool, owner).await;
    assert_eq!(
        get(&pool, uri, Some(owner_cookie)).await.status(),
        StatusCode::OK
    );
}

#[sqlx::test]
async fn stats_match_a_manual_count(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    seed_scrobbles(&pool, user_id, 3).await;
    sqlx::query(
        "INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         SELECT $1::bigint, id, now() - interval '40 days', 100 FROM tracks LIMIT 1",
    )
    .bind(user_id)
    .execute(&pool)
    .await
    .unwrap();

    let week = body_json(get(&pool, "/api/v1/users/nel/stats?period=week", None).await).await;
    assert_eq!(week["scrobbles"], 3);
    assert_eq!(week["minutes"], 5); // 300 s
    assert_eq!(week["top_artists"][0]["artist"], "Artist");
    assert_eq!(week["top_artists"][0]["plays"], 3);
    assert_eq!(week["top_tracks"][0]["title"], "Song");
    assert_eq!(week["top_albums"][0]["album"], "Album");
    assert_eq!(week["top_albums"][0]["artist"], "Artist");
    assert_eq!(week["top_albums"][0]["plays"], 3);
    assert_eq!(week["hours"].as_array().unwrap().len(), 24);
    let week_hour_total: i64 = week["hours"]
        .as_array()
        .unwrap()
        .iter()
        .map(|entry| entry["scrobbles"].as_i64().unwrap())
        .sum();
    assert_eq!(week_hour_total, 3);

    let month = body_json(get(&pool, "/api/v1/users/nel/stats?period=month", None).await).await;
    assert_eq!(month["scrobbles"], 3);

    let all = body_json(get(&pool, "/api/v1/users/nel/stats?period=all", None).await).await;
    assert_eq!(all["scrobbles"], 4);
    assert_eq!(all["minutes"], 6); // 400 s
}

#[sqlx::test]
async fn activity_returns_daily_counts_for_the_last_year(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    seed_scrobbles(&pool, user_id, 3).await;
    sqlx::query(
        "INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         SELECT $1::bigint, id, now() - interval '400 days', 100 FROM tracks LIMIT 1",
    )
    .bind(user_id)
    .execute(&pool)
    .await
    .unwrap();

    let body = body_json(get(&pool, "/api/v1/users/nel/activity", None).await).await;
    let days = body["days"].as_array().unwrap();
    assert!(!days.is_empty());
    let total: i64 = days
        .iter()
        .map(|day| day["scrobbles"].as_i64().unwrap())
        .sum();
    assert_eq!(total, 3);
}

#[sqlx::test]
async fn wrapped_summarizes_the_selected_year(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    seed_scrobbles(&pool, user_id, 3).await;
    sqlx::query(
        "INSERT INTO tracks (title, artist, album, duration_s) \
         VALUES ('Other', 'Other Artist', 'Other Album', 180)",
    )
    .execute(&pool)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         SELECT $1::bigint, id, date_trunc('year', now()) + interval '1 month', 180 \
         FROM tracks WHERE title = 'Other'",
    )
    .bind(user_id)
    .execute(&pool)
    .await
    .unwrap();

    let year = Utc::now().year();
    let body = body_json(
        get(
            &pool,
            &format!("/api/v1/users/nel/wrapped?year={year}"),
            None,
        )
        .await,
    )
    .await;

    assert_eq!(body["year"], year);
    assert_eq!(body["scrobbles"], 4);
    assert_eq!(body["minutes"], 8); // 300 s + 180 s
    assert_eq!(body["unique_artists"], 2);
    assert_eq!(body["unique_tracks"], 2);
    assert_eq!(body["unique_albums"], 2);
    assert!(body["active_days"].as_i64().unwrap() >= 1);
    assert_eq!(body["top_artists"].as_array().unwrap().len(), 2);
    assert_eq!(body["top_artists"][0]["artist"], "Artist");
    assert_eq!(body["top_artists"][0]["plays"], 3);
    assert_eq!(body["top_tracks"][0]["title"], "Song");
    assert_eq!(body["top_albums"][0]["album"], "Album");
    assert!(body["busiest_day"].is_object());
    assert!(body["top_hour"].is_object());
    assert!(body["top_hour"]["scrobbles"].as_i64().unwrap() >= 1);

    let default_year = body_json(get(&pool, "/api/v1/users/nel/wrapped", None).await).await;
    assert_eq!(default_year["year"], year);

    let invalid = get(&pool, "/api/v1/users/nel/wrapped?year=1969", None).await;
    assert_eq!(invalid.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn an_unknown_period_is_rejected(pool: PgPool) {
    seed_user(&pool, 1, "nel").await;

    let response = get(&pool, "/api/v1/users/nel/stats?period=decade", None).await;

    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn now_playing_is_visible_until_it_expires(pool: PgPool) {
    let user_id = seed_user(&pool, 1, "nel").await;
    seed_scrobbles(&pool, user_id, 1).await;
    let uri = "/api/v1/users/nel/nowplaying";

    assert_eq!(get(&pool, uri, None).await.status(), StatusCode::NO_CONTENT);

    sqlx::query(
        "INSERT INTO now_playing (user_id, track_id, started_at, expires_at) \
         SELECT $1::bigint, id, now(), now() + interval '5 minutes' FROM tracks LIMIT 1",
    )
    .bind(user_id)
    .execute(&pool)
    .await
    .unwrap();

    let response = get(&pool, uri, None).await;
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["title"], "Song");

    sqlx::query("UPDATE now_playing SET expires_at = now() - interval '1 minute'")
        .execute(&pool)
        .await
        .unwrap();
    assert_eq!(get(&pool, uri, None).await.status(), StatusCode::NO_CONTENT);
}
