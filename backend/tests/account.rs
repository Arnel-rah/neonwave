mod common;

use axum::http::StatusCode;
use common::{body_json, request, seed_user, session_cookie, test_app};
use serde_json::json;
use sqlx::PgPool;
use tower::ServiceExt;

async fn seed_scrobble(pool: &PgPool, user_id: i64, title: &str) {
    sqlx::query(
        "WITH t AS ( \
           INSERT INTO tracks (title, artist, album, duration_s) \
           VALUES ($2, 'Artist', 'Album', 200) \
           ON CONFLICT (title, artist, album) WHERE source = 'catalog' DO UPDATE SET duration_s = tracks.duration_s \
           RETURNING id) \
         INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         SELECT $1::bigint, t.id, now(), 100 FROM t",
    )
    .bind(user_id)
    .bind(title)
    .execute(pool)
    .await
    .unwrap();
}

async fn count(pool: &PgPool, table: &str) -> i64 {
    sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
        .fetch_one(pool)
        .await
        .unwrap()
}

#[sqlx::test]
async fn export_requires_authentication(pool: PgPool) {
    let response = test_app(pool)
        .oneshot(request("GET", "/api/v1/me/export", None, None))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(body_json(response).await["error"]["code"], "unauthorized");
}

#[sqlx::test]
async fn export_returns_only_the_users_data_as_an_attachment(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    seed_scrobble(&pool, nel, "Mine").await;
    seed_scrobble(&pool, yumei, "Hers").await;
    sqlx::query("INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2)")
        .bind(nel)
        .bind(yumei)
        .execute(&pool)
        .await
        .unwrap();
    let cookie = session_cookie(&pool, nel).await;

    let response = test_app(pool)
        .oneshot(request("GET", "/api/v1/me/export", Some(cookie), None))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(
        response.headers()["content-type"],
        "application/json; charset=utf-8"
    );
    let disposition = response.headers()["content-disposition"]
        .to_str()
        .unwrap()
        .to_owned();
    assert!(disposition.starts_with("attachment;"));
    assert!(disposition.contains("auralus-export-nel.json"));

    let body = body_json(response).await;
    assert_eq!(body["schema_version"], "1.1");
    assert_eq!(body["user"]["username"], "nel");
    assert!(body["user"]["created_at"].is_string());
    assert_eq!(body["scrobbles"].as_array().unwrap().len(), 1);
    assert_eq!(body["scrobbles"][0]["title"], "Mine");
    assert_eq!(body["following"], json!(["yumei"]));
    assert_eq!(body["followers"], json!([]));
}

#[sqlx::test]
async fn delete_me_removes_all_user_data_and_clears_the_cookie(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    seed_scrobble(&pool, nel, "Mine").await;
    sqlx::query("INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2), ($2, $1)")
        .bind(nel)
        .bind(yumei)
        .execute(&pool)
        .await
        .unwrap();
    sqlx::query(
        "INSERT INTO now_playing (user_id, track_id, started_at, expires_at) \
         SELECT $1::bigint, id, now(), now() + interval '5 minutes' FROM tracks LIMIT 1",
    )
    .bind(nel)
    .execute(&pool)
    .await
    .unwrap();
    let cookie = session_cookie(&pool, nel).await;

    let response = test_app(pool.clone())
        .oneshot(request("DELETE", "/api/v1/me", Some(cookie.clone()), None))
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::NO_CONTENT);
    assert!(
        response.headers()["set-cookie"]
            .to_str()
            .unwrap()
            .contains("auralus_session=;")
    );

    assert_eq!(count(&pool, "users").await, 1);
    assert_eq!(count(&pool, "sessions").await, 0);
    assert_eq!(count(&pool, "scrobbles").await, 0);
    assert_eq!(count(&pool, "follows").await, 0);
    assert_eq!(count(&pool, "now_playing").await, 0);
    assert_eq!(count(&pool, "tracks").await, 1);

    let me = test_app(pool)
        .oneshot(request("GET", "/api/v1/me", Some(cookie), None))
        .await
        .unwrap();
    assert_eq!(me.status(), StatusCode::UNAUTHORIZED);
}
