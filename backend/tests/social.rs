mod common;

use axum::{
    body::Body,
    http::{Response, StatusCode},
};
use common::{body_json, request, seed_user, session_cookie, test_app};
use futures_util::StreamExt;
use sqlx::PgPool;
use tower::ServiceExt;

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

async fn count(pool: &PgPool, table: &str) -> i64 {
    sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
        .fetch_one(pool)
        .await
        .unwrap()
}

async fn seed_scrobbles(pool: &PgPool, user_id: i64, title: &str, count: i32) {
    sqlx::query(
        "WITH t AS ( \
           INSERT INTO tracks (title, artist, album, duration_s) \
           VALUES ($3, 'Artist', 'Album', 200) \
           ON CONFLICT (title, artist, album) WHERE source = 'catalog' DO UPDATE SET duration_s = tracks.duration_s \
           RETURNING id) \
         INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         SELECT $1::bigint, t.id, now() - make_interval(mins => g), 100 \
         FROM t, generate_series(1, $2::int) AS g",
    )
    .bind(user_id)
    .bind(count)
    .bind(title)
    .execute(pool)
    .await
    .unwrap();
}

#[sqlx::test]
async fn following_is_idempotent_and_reversible(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    seed_user(&pool, 2, "yumei").await;
    let cookie = session_cookie(&pool, nel).await;

    for _ in 0..2 {
        let response = call(
            &pool,
            "PUT",
            "/api/v1/follows/yumei",
            Some(cookie.clone()),
            None,
        )
        .await;
        assert_eq!(response.status(), StatusCode::NO_CONTENT);
    }
    assert_eq!(count(&pool, "follows").await, 1);

    for _ in 0..2 {
        let response = call(
            &pool,
            "DELETE",
            "/api/v1/follows/yumei",
            Some(cookie.clone()),
            None,
        )
        .await;
        assert_eq!(response.status(), StatusCode::NO_CONTENT);
    }
    assert_eq!(count(&pool, "follows").await, 0);
}

#[sqlx::test]
async fn nobody_can_follow_themselves_or_a_ghost(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;

    let myself = call(
        &pool,
        "PUT",
        "/api/v1/follows/nel",
        Some(cookie.clone()),
        None,
    )
    .await;
    assert_eq!(myself.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let ghost = call(&pool, "PUT", "/api/v1/follows/ghost", Some(cookie), None).await;
    assert_eq!(ghost.status(), StatusCode::NOT_FOUND);
    assert_eq!(count(&pool, "follows").await, 0);
}

#[sqlx::test]
async fn social_routes_require_a_session(pool: PgPool) {
    seed_user(&pool, 1, "nel").await;

    let follow = call(&pool, "PUT", "/api/v1/follows/nel", None, None).await;
    assert_eq!(follow.status(), StatusCode::UNAUTHORIZED);

    let feed = call(&pool, "GET", "/api/v1/feed", None, None).await;
    assert_eq!(feed.status(), StatusCode::UNAUTHORIZED);

    let friends = call(&pool, "GET", "/api/v1/friends", None, None).await;
    assert_eq!(friends.status(), StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn friends_returns_followed_profiles_without_suggestions(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    seed_user(&pool, 3, "stranger").await;
    sqlx::query(
        "UPDATE users SET display_name = 'Yumei', avatar_url = 'https://example.com/yumei.jpg' \
         WHERE id = $1",
    )
    .bind(yumei)
    .execute(&pool)
    .await
    .unwrap();
    let cookie = session_cookie(&pool, nel).await;
    call(
        &pool,
        "PUT",
        "/api/v1/follows/yumei",
        Some(cookie.clone()),
        None,
    )
    .await;

    let body = body_json(call(&pool, "GET", "/api/v1/friends", Some(cookie), None).await).await;

    let friends = body["friends"].as_array().unwrap();
    assert_eq!(friends.len(), 1);
    assert_eq!(friends[0]["username"], "yumei");
    assert_eq!(friends[0]["display_name"], "Yumei");
    assert_eq!(friends[0]["avatar_url"], "https://example.com/yumei.jpg");
    assert_eq!(friends[0]["is_public"], true);
    assert!(body["suggestions"].as_array().unwrap().is_empty());
}

#[sqlx::test]
async fn friends_suggests_other_public_profiles_when_none_followed(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    seed_user(&pool, 2, "yumei").await;
    let hidden = seed_user(&pool, 3, "hidden").await;
    seed_user(&pool, 4, "mika").await;
    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(hidden)
        .execute(&pool)
        .await
        .unwrap();
    let cookie = session_cookie(&pool, nel).await;

    let body =
        body_json(call(&pool, "GET", "/api/v1/friends", Some(cookie.clone()), None).await).await;

    assert!(body["friends"].as_array().unwrap().is_empty());
    let suggested: Vec<_> = body["suggestions"]
        .as_array()
        .unwrap()
        .iter()
        .map(|profile| profile["username"].as_str().unwrap())
        .collect();
    assert_eq!(suggested, vec!["yumei", "mika"]);
    assert!(suggested.iter().all(|username| *username != "nel"));

    call(
        &pool,
        "PUT",
        "/api/v1/follows/yumei",
        Some(cookie.clone()),
        None,
    )
    .await;
    let after_follow =
        body_json(call(&pool, "GET", "/api/v1/friends", Some(cookie), None).await).await;
    assert_eq!(after_follow["friends"].as_array().unwrap().len(), 1);
    assert!(after_follow["suggestions"].as_array().unwrap().is_empty());
}

#[sqlx::test]
async fn the_profile_reports_followers_and_follow_state(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    seed_user(&pool, 2, "yumei").await;
    let cookie = session_cookie(&pool, nel).await;
    call(
        &pool,
        "PUT",
        "/api/v1/follows/yumei",
        Some(cookie.clone()),
        None,
    )
    .await;

    let as_nel =
        body_json(call(&pool, "GET", "/api/v1/users/yumei", Some(cookie), None).await).await;
    assert_eq!(as_nel["followers"], 1);
    assert_eq!(as_nel["is_following"], true);
    assert_eq!(as_nel["is_me"], false);

    let anonymous = body_json(call(&pool, "GET", "/api/v1/users/yumei", None, None).await).await;
    assert_eq!(anonymous["followers"], 1);
    assert_eq!(anonymous["is_following"], false);
}

#[sqlx::test]
async fn the_feed_shows_followed_users_only_and_paginates(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    let stranger = seed_user(&pool, 3, "stranger").await;
    seed_scrobbles(&pool, nel, "Mine", 2).await;
    seed_scrobbles(&pool, yumei, "Hers", 3).await;
    seed_scrobbles(&pool, stranger, "Not followed", 2).await;
    let cookie = session_cookie(&pool, nel).await;
    call(
        &pool,
        "PUT",
        "/api/v1/follows/yumei",
        Some(cookie.clone()),
        None,
    )
    .await;

    let first = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/feed?limit=2",
            Some(cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(first["items"].as_array().unwrap().len(), 2);
    assert_eq!(first["items"][0]["username"], "yumei");
    let cursor = first["next_cursor"].as_str().unwrap().to_owned();

    let second = body_json(
        call(
            &pool,
            "GET",
            &format!("/api/v1/feed?limit=2&before={cursor}"),
            Some(cookie),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(second["items"].as_array().unwrap().len(), 1);
    assert!(second["next_cursor"].is_null());
}

#[sqlx::test]
async fn private_users_disappear_from_the_feed(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    seed_scrobbles(&pool, yumei, "Hers", 3).await;
    let cookie = session_cookie(&pool, nel).await;
    call(
        &pool,
        "PUT",
        "/api/v1/follows/yumei",
        Some(cookie.clone()),
        None,
    )
    .await;
    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(yumei)
        .execute(&pool)
        .await
        .unwrap();

    let feed = body_json(call(&pool, "GET", "/api/v1/feed", Some(cookie), None).await).await;

    assert_eq!(feed["items"].as_array().unwrap().len(), 0);
}

#[sqlx::test]
async fn patch_me_switches_the_profile_to_private(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;

    let response = call(
        &pool,
        "PATCH",
        "/api/v1/me",
        Some(cookie.clone()),
        Some(r#"{"is_public":false}"#),
    )
    .await;
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["is_public"], false);

    let anonymous = call(&pool, "GET", "/api/v1/users/nel/recent", None, None).await;
    assert_eq!(anonymous.status(), StatusCode::FORBIDDEN);

    let owner = call(&pool, "GET", "/api/v1/users/nel/recent", Some(cookie), None).await;
    assert_eq!(owner.status(), StatusCode::OK);
}

#[sqlx::test]
async fn the_now_playing_stream_sends_the_current_state_first(pool: PgPool) {
    seed_user(&pool, 1, "nel").await;

    let response = call(
        &pool,
        "GET",
        "/api/v1/users/nel/nowplaying/stream",
        None,
        None,
    )
    .await;

    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(response.headers()["content-type"], "text/event-stream");

    let mut body = response.into_body().into_data_stream();
    let first = body.next().await.unwrap().unwrap();
    let text = String::from_utf8(first.to_vec()).unwrap();
    assert!(text.contains("event: nowplaying"));
    assert!(text.contains("data: null"));
}

#[sqlx::test]
async fn the_stream_respects_private_profiles(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(nel)
        .execute(&pool)
        .await
        .unwrap();

    let anonymous = call(
        &pool,
        "GET",
        "/api/v1/users/nel/nowplaying/stream",
        None,
        None,
    )
    .await;

    assert_eq!(anonymous.status(), StatusCode::FORBIDDEN);
}
