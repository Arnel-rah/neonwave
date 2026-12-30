mod common;

use axum::{
    body::Body,
    http::{Response, StatusCode},
};
use common::{body_json, request, seed_user, session_cookie, test_app};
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

async fn notification_count(pool: &PgPool) -> i64 {
    sqlx::query_scalar("SELECT count(*) FROM notifications")
        .fetch_one(pool)
        .await
        .unwrap()
}

#[sqlx::test]
async fn following_creates_a_notification_for_the_followed_user(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    sqlx::query(
        "UPDATE users SET display_name = 'Nel', avatar_url = 'https://example.com/nel.jpg' \
         WHERE id = $1",
    )
    .bind(nel)
    .execute(&pool)
    .await
    .unwrap();
    let nel_cookie = session_cookie(&pool, nel).await;
    let yumei_cookie = session_cookie(&pool, yumei).await;

    let initial = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications",
            Some(yumei_cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    assert!(initial["items"].as_array().unwrap().is_empty());
    assert_eq!(initial["unread_count"], 0);

    for _ in 0..2 {
        let follow = call(
            &pool,
            "PUT",
            "/api/v1/follows/yumei",
            Some(nel_cookie.clone()),
            None,
        )
        .await;
        assert_eq!(follow.status(), StatusCode::NO_CONTENT);
    }
    assert_eq!(notification_count(&pool).await, 1);

    let list = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications",
            Some(yumei_cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(list["unread_count"], 1);
    let items = list["items"].as_array().unwrap();
    assert_eq!(items.len(), 1);
    let item = &items[0];
    assert_eq!(item["kind"], "follow");
    assert_eq!(item["actor_username"], "nel");
    assert_eq!(item["actor_display_name"], "Nel");
    assert_eq!(item["actor_avatar_url"], "https://example.com/nel.jpg");
    assert!(item["read_at"].is_null());
    let notification_id = item["id"].as_i64().unwrap();

    let follower_list = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications",
            Some(nel_cookie),
            None,
        )
        .await,
    )
    .await;
    assert!(follower_list["items"].as_array().unwrap().is_empty());
    assert_eq!(follower_list["unread_count"], 0);

    let wrong_owner = call(
        &pool,
        "POST",
        &format!("/api/v1/notifications/{notification_id}/read"),
        Some(session_cookie(&pool, nel).await),
        None,
    )
    .await;
    assert_eq!(wrong_owner.status(), StatusCode::NOT_FOUND);

    for _ in 0..2 {
        let read = call(
            &pool,
            "POST",
            &format!("/api/v1/notifications/{notification_id}/read"),
            Some(yumei_cookie.clone()),
            None,
        )
        .await;
        assert_eq!(read.status(), StatusCode::NO_CONTENT);
    }

    let after_read = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications",
            Some(yumei_cookie),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(after_read["unread_count"], 0);
    assert!(after_read["items"][0]["read_at"].is_string());
}

#[sqlx::test]
async fn mark_all_read_is_scoped_to_the_recipient(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    let mika = seed_user(&pool, 3, "mika").await;
    let nel_cookie = session_cookie(&pool, nel).await;
    let yumei_cookie = session_cookie(&pool, yumei).await;
    let mika_cookie = session_cookie(&pool, mika).await;

    for (uri, cookie) in [
        ("/api/v1/follows/yumei", &nel_cookie),
        ("/api/v1/follows/yumei", &mika_cookie),
        ("/api/v1/follows/nel", &mika_cookie),
    ] {
        let follow = call(&pool, "PUT", uri, Some(cookie.clone()), None).await;
        assert_eq!(follow.status(), StatusCode::NO_CONTENT);
    }

    let yumei_before = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications",
            Some(yumei_cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(yumei_before["unread_count"], 2);
    assert_eq!(yumei_before["items"].as_array().unwrap().len(), 2);

    for _ in 0..2 {
        let read_all = call(
            &pool,
            "POST",
            "/api/v1/notifications/read-all",
            Some(yumei_cookie.clone()),
            None,
        )
        .await;
        assert_eq!(read_all.status(), StatusCode::NO_CONTENT);
    }

    let yumei_after = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications",
            Some(yumei_cookie),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(yumei_after["unread_count"], 0);
    assert!(
        yumei_after["items"]
            .as_array()
            .unwrap()
            .iter()
            .all(|item| item["read_at"].is_string())
    );

    let nel_notifications = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications",
            Some(nel_cookie),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(nel_notifications["unread_count"], 1);
    assert!(nel_notifications["items"][0]["read_at"].is_null());
}

#[sqlx::test]
async fn notification_list_is_ordered_and_limited(pool: PgPool) {
    let target = seed_user(&pool, 1, "target").await;
    let alpha = seed_user(&pool, 2, "alpha").await;
    let bravo = seed_user(&pool, 3, "bravo").await;
    let charlie = seed_user(&pool, 4, "charlie").await;
    let target_cookie = session_cookie(&pool, target).await;

    for (user_id, username) in [(alpha, "target"), (bravo, "target"), (charlie, "target")] {
        let cookie = session_cookie(&pool, user_id).await;
        let follow = call(
            &pool,
            "PUT",
            &format!("/api/v1/follows/{username}"),
            Some(cookie),
            None,
        )
        .await;
        assert_eq!(follow.status(), StatusCode::NO_CONTENT);
    }

    let limited = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/notifications?limit=2",
            Some(target_cookie),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(limited["unread_count"], 3);
    let items = limited["items"].as_array().unwrap();
    assert_eq!(items.len(), 2);
    assert_eq!(items[0]["actor_username"], "charlie");
    assert_eq!(items[1]["actor_username"], "bravo");
}

#[sqlx::test]
async fn notification_routes_require_a_session(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    seed_user(&pool, 2, "yumei").await;

    for (method, uri) in [
        ("GET", "/api/v1/notifications"),
        ("POST", "/api/v1/notifications/read-all"),
        ("POST", "/api/v1/notifications/1/read"),
    ] {
        let response = call(&pool, method, uri, None, None).await;
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    let cookie = session_cookie(&pool, nel).await;
    let self_follow = call(&pool, "PUT", "/api/v1/follows/nel", Some(cookie), None).await;
    assert_eq!(self_follow.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(notification_count(&pool).await, 0);
}
