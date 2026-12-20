mod common;

use axum::{
    body::Body,
    http::{Response, StatusCode},
};
use common::{body_json, request, seed_user, session_cookie, test_app};
use sqlx::PgPool;
use tower::ServiceExt;

const TRACK: &str = r#"{"number":"01","title":"Medicine","artist":"Bring Me The Horizon","subtitle":"Radio edit","album":"amo","year":2019,"duration_s":200,"cover_url":"https://example.com/cover.jpg"}"#;
const OTHER_TRACK: &str =
    r#"{"title":"After Hours","artist":"The Weeknd","album":"After Hours","duration_s":201}"#;

fn track_body(track: &str) -> String {
    format!(r#"{{"track":{track}}}"#)
}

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

async fn create_playlist(pool: &PgPool, cookie: &str, body: &str) -> serde_json::Value {
    let response = call(
        pool,
        "POST",
        "/api/v1/playlists",
        Some(cookie.to_owned()),
        Some(body),
    )
    .await;
    assert_eq!(response.status(), StatusCode::CREATED);
    body_json(response).await
}

#[sqlx::test]
async fn favorites_require_a_session_and_are_idempotent(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;

    let anonymous = call(&pool, "GET", "/api/v1/favorites", None, None).await;
    assert_eq!(anonymous.status(), StatusCode::UNAUTHORIZED);

    let body = track_body(TRACK);
    let first = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie.clone()),
        Some(&body),
    )
    .await;
    assert_eq!(first.status(), StatusCode::CREATED);
    let track_id = body_json(first).await["track_id"].as_i64().unwrap();

    let second = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(cookie.clone()),
        Some(&body),
    )
    .await;
    assert_eq!(second.status(), StatusCode::OK);
    assert_eq!(body_json(second).await["track_id"].as_i64(), Some(track_id));

    let list = body_json(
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
    let items = list["items"].as_array().unwrap();
    assert_eq!(items.len(), 1);
    assert_eq!(items[0]["track_id"], track_id);
    assert_eq!(items[0]["title"], "Medicine");
    assert_eq!(items[0]["number"], "01");
    assert_eq!(items[0]["subtitle"], "Radio edit");
    assert_eq!(items[0]["year"], 2019);

    for _ in 0..2 {
        let removed = call(
            &pool,
            "DELETE",
            &format!("/api/v1/favorites/{track_id}"),
            Some(cookie.clone()),
            None,
        )
        .await;
        assert_eq!(removed.status(), StatusCode::NO_CONTENT);
    }

    let empty = body_json(call(&pool, "GET", "/api/v1/favorites", Some(cookie), None).await).await;
    assert_eq!(empty["items"].as_array().unwrap().len(), 0);
}

#[sqlx::test]
async fn favorites_are_private_and_reject_invalid_tracks(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    let nel_cookie = session_cookie(&pool, nel).await;
    let yumei_cookie = session_cookie(&pool, yumei).await;

    let saved = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(nel_cookie),
        Some(&track_body(TRACK)),
    )
    .await;
    assert_eq!(saved.status(), StatusCode::CREATED);

    let yumei_list =
        body_json(call(&pool, "GET", "/api/v1/favorites", Some(yumei_cookie), None).await).await;
    assert_eq!(yumei_list["items"].as_array().unwrap().len(), 0);

    let invalid = r#"{"track":{"title":"Silence","artist":"Nobody","duration_s":0}}"#;
    let response = call(
        &pool,
        "PUT",
        "/api/v1/favorites",
        Some(session_cookie(&pool, nel).await),
        Some(invalid),
    )
    .await;
    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn playlists_crud_requires_owner_and_manages_tracks(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    let cookie = session_cookie(&pool, nel).await;
    let other_cookie = session_cookie(&pool, yumei).await;

    let anonymous_create = call(
        &pool,
        "POST",
        "/api/v1/playlists",
        None,
        Some(r#"{"name":"Night Drive"}"#),
    )
    .await;
    assert_eq!(anonymous_create.status(), StatusCode::UNAUTHORIZED);

    let invalid_name = call(
        &pool,
        "POST",
        "/api/v1/playlists",
        Some(cookie.clone()),
        Some(r#"{"name":"   "}"#),
    )
    .await;
    assert_eq!(invalid_name.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let playlist = create_playlist(
        &pool,
        &cookie,
        r#"{"name":"  Night Drive ","description":" After midnight "}"#,
    )
    .await;
    let playlist_id = playlist["id"].as_i64().unwrap();
    assert_eq!(playlist["name"], "Night Drive");
    assert_eq!(playlist["description"], "After midnight");
    assert_eq!(playlist["track_count"], 0);
    assert_eq!(playlist["is_public"], true);

    let own_list = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/playlists",
            Some(cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(own_list["items"].as_array().unwrap().len(), 1);

    let other_list = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/playlists",
            Some(other_cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(other_list["items"].as_array().unwrap().len(), 0);

    let added = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{playlist_id}/tracks"),
        Some(cookie.clone()),
        Some(&track_body(TRACK)),
    )
    .await;
    assert_eq!(added.status(), StatusCode::CREATED);
    let added_json = body_json(added).await;
    let track_id = added_json["track_id"].as_i64().unwrap();
    assert_eq!(added_json["added"], true);

    let duplicate = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{playlist_id}/tracks"),
        Some(cookie.clone()),
        Some(&track_body(TRACK)),
    )
    .await;
    assert_eq!(duplicate.status(), StatusCode::OK);
    assert_eq!(body_json(duplicate).await["added"], false);

    let added_other = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{playlist_id}/tracks"),
        Some(cookie.clone()),
        Some(&track_body(OTHER_TRACK)),
    )
    .await;
    assert_eq!(added_other.status(), StatusCode::CREATED);
    let other_track_id = body_json(added_other).await["track_id"].as_i64().unwrap();

    let public_detail = body_json(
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
    assert_eq!(public_detail["track_count"], 2);
    let tracks = public_detail["tracks"].as_array().unwrap();
    assert_eq!(tracks.len(), 2);
    assert_eq!(tracks[0]["id"], track_id);
    assert_eq!(tracks[0]["title"], "Medicine");
    assert_eq!(tracks[0]["number"], "01");
    assert_eq!(tracks[1]["title"], "After Hours");

    let forbidden_patch = call(
        &pool,
        "PATCH",
        &format!("/api/v1/playlists/{playlist_id}"),
        Some(other_cookie.clone()),
        Some(r#"{"name":"Hijacked"}"#),
    )
    .await;
    assert_eq!(forbidden_patch.status(), StatusCode::FORBIDDEN);

    let patched = call(
        &pool,
        "PATCH",
        &format!("/api/v1/playlists/{playlist_id}"),
        Some(cookie.clone()),
        Some(r#"{"name":"Night Drive","is_public":false}"#),
    )
    .await;
    assert_eq!(patched.status(), StatusCode::OK);
    assert_eq!(body_json(patched).await["is_public"], false);

    let hidden = call(
        &pool,
        "GET",
        &format!("/api/v1/playlists/{playlist_id}"),
        None,
        None,
    )
    .await;
    assert_eq!(hidden.status(), StatusCode::FORBIDDEN);

    let private_profile_lists =
        body_json(call(&pool, "GET", "/api/v1/users/nel/playlists", None, None).await).await;
    assert_eq!(private_profile_lists["items"].as_array().unwrap().len(), 0);

    call(
        &pool,
        "PATCH",
        &format!("/api/v1/playlists/{playlist_id}"),
        Some(cookie.clone()),
        Some(r#"{"is_public":true}"#),
    )
    .await;
    let visible_profile_lists =
        body_json(call(&pool, "GET", "/api/v1/users/nel/playlists", None, None).await).await;
    assert_eq!(visible_profile_lists["items"].as_array().unwrap().len(), 1);

    let reordered = call(
        &pool,
        "PUT",
        &format!("/api/v1/playlists/{playlist_id}/order"),
        Some(cookie.clone()),
        Some(&format!(r#"{{"track_ids":[{other_track_id},{track_id}]}}"#)),
    )
    .await;
    assert_eq!(reordered.status(), StatusCode::NO_CONTENT);

    let reordered_detail = body_json(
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
    assert_eq!(reordered_detail["tracks"][0]["title"], "After Hours");

    let bad_order = call(
        &pool,
        "PUT",
        &format!("/api/v1/playlists/{playlist_id}/order"),
        Some(cookie.clone()),
        Some(&format!(r#"{{"track_ids":[{track_id}]}}"#)),
    )
    .await;
    assert_eq!(bad_order.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let removed_track = call(
        &pool,
        "DELETE",
        &format!("/api/v1/playlists/{playlist_id}/tracks/{track_id}"),
        Some(cookie.clone()),
        None,
    )
    .await;
    assert_eq!(removed_track.status(), StatusCode::NO_CONTENT);

    let after_remove = body_json(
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
    assert_eq!(after_remove["track_count"], 1);
    assert_eq!(after_remove["tracks"].as_array().unwrap().len(), 1);

    let forbidden_delete = call(
        &pool,
        "DELETE",
        &format!("/api/v1/playlists/{playlist_id}"),
        Some(other_cookie),
        None,
    )
    .await;
    assert_eq!(forbidden_delete.status(), StatusCode::FORBIDDEN);

    let deleted = call(
        &pool,
        "DELETE",
        &format!("/api/v1/playlists/{playlist_id}"),
        Some(cookie),
        None,
    )
    .await;
    assert_eq!(deleted.status(), StatusCode::NO_CONTENT);

    let gone = call(
        &pool,
        "GET",
        &format!("/api/v1/playlists/{playlist_id}"),
        None,
        None,
    )
    .await;
    assert_eq!(gone.status(), StatusCode::NOT_FOUND);
}

#[sqlx::test]
async fn bulk_import_adds_tracks_once_and_rejects_bad_payloads(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;
    let playlist = create_playlist(&pool, &cookie, r#"{"name":"Imported"}"#).await;
    let playlist_id = playlist["id"].as_i64().unwrap();

    let payload = format!(r#"{{"tracks":[{TRACK},{OTHER_TRACK},{TRACK}]}}"#);
    let imported = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{playlist_id}/import"),
        Some(cookie.clone()),
        Some(&payload),
    )
    .await;
    assert_eq!(imported.status(), StatusCode::CREATED);
    let imported_json = body_json(imported).await;
    assert_eq!(imported_json["added"], 2);
    assert_eq!(imported_json["skipped"], 1);
    assert_eq!(imported_json["track_ids"].as_array().unwrap().len(), 3);

    let detail = body_json(
        call(
            &pool,
            "GET",
            &format!("/api/v1/playlists/{playlist_id}"),
            Some(cookie.clone()),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(detail["tracks"].as_array().unwrap().len(), 2);

    let bad_payload =
        format!(r#"{{"tracks":[{{"title":"Broken","artist":"Nobody","duration_s":0}},{TRACK}]}}"#);
    let invalid = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{playlist_id}/import"),
        Some(cookie.clone()),
        Some(&bad_payload),
    )
    .await;
    assert_eq!(invalid.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let empty = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{playlist_id}/import"),
        Some(cookie),
        Some(r#"{"tracks":[]}"#),
    )
    .await;
    assert_eq!(empty.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let unchanged = body_json(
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
    assert_eq!(unchanged["tracks"].as_array().unwrap().len(), 2);
}

#[sqlx::test]
async fn discover_lists_public_playlists_and_hides_private_profiles(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let nel_cookie = session_cookie(&pool, nel).await;
    let arya = seed_user(&pool, 2, "arya").await;
    let arya_cookie = session_cookie(&pool, arya).await;

    let nel_public = create_playlist(
        &pool,
        &nel_cookie,
        r#"{"name":"Nel public","description":"Neon mix"}"#,
    )
    .await;
    let nel_public_id = nel_public["id"].as_i64().unwrap();
    let added = call(
        &pool,
        "POST",
        &format!("/api/v1/playlists/{nel_public_id}/tracks"),
        Some(nel_cookie.clone()),
        Some(&track_body(TRACK)),
    )
    .await;
    assert_eq!(added.status(), StatusCode::CREATED);

    create_playlist(
        &pool,
        &nel_cookie,
        r#"{"name":"Nel private","is_public":false}"#,
    )
    .await;
    create_playlist(&pool, &arya_cookie, r#"{"name":"Arya public"}"#).await;

    let anonymous =
        body_json(call(&pool, "GET", "/api/v1/discover/playlists", None, None).await).await;
    let items = anonymous["items"].as_array().unwrap();
    assert_eq!(items.len(), 2);
    let names: Vec<&str> = items
        .iter()
        .map(|item| item["name"].as_str().unwrap())
        .collect();
    assert_eq!(names, vec!["Arya public", "Nel public"]);

    let nel_item = items
        .iter()
        .find(|item| item["name"] == "Nel public")
        .unwrap();
    assert_eq!(nel_item["owner_username"], "nel");
    assert_eq!(nel_item["track_count"], 1);
    assert_eq!(nel_item["description"], "Neon mix");

    let detail = body_json(
        call(
            &pool,
            "GET",
            &format!("/api/v1/playlists/{nel_public_id}"),
            None,
            None,
        )
        .await,
    )
    .await;
    assert_eq!(detail["owner"]["username"], "nel");
    assert_eq!(detail["tracks"].as_array().unwrap().len(), 1);

    let limited = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/discover/playlists?limit=1",
            None,
            None,
        )
        .await,
    )
    .await;
    assert_eq!(limited["items"].as_array().unwrap().len(), 1);

    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(nel)
        .execute(&pool)
        .await
        .unwrap();

    let hidden_owner =
        body_json(call(&pool, "GET", "/api/v1/discover/playlists", None, None).await).await;
    let hidden_items = hidden_owner["items"].as_array().unwrap();
    assert_eq!(hidden_items.len(), 1);
    assert_eq!(hidden_items[0]["name"], "Arya public");

    let forbidden_detail = call(
        &pool,
        "GET",
        &format!("/api/v1/playlists/{nel_public_id}"),
        None,
        None,
    )
    .await;
    assert_eq!(forbidden_detail.status(), StatusCode::FORBIDDEN);

    let owner_detail = call(
        &pool,
        "GET",
        &format!("/api/v1/playlists/{nel_public_id}"),
        Some(nel_cookie),
        None,
    )
    .await;
    assert_eq!(owner_detail.status(), StatusCode::OK);
}

#[sqlx::test]
async fn profile_playlists_respect_profile_privacy(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;
    create_playlist(&pool, &cookie, r#"{"name":"Public list"}"#).await;
    create_playlist(
        &pool,
        &cookie,
        r#"{"name":"Private list","is_public":false}"#,
    )
    .await;
    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(nel)
        .execute(&pool)
        .await
        .unwrap();

    let anonymous_private_profile =
        call(&pool, "GET", "/api/v1/users/nel/playlists", None, None).await;
    assert_eq!(anonymous_private_profile.status(), StatusCode::FORBIDDEN);

    sqlx::query("UPDATE users SET is_public = true WHERE id = $1")
        .bind(nel)
        .execute(&pool)
        .await
        .unwrap();

    let anonymous =
        body_json(call(&pool, "GET", "/api/v1/users/nel/playlists", None, None).await).await;
    let public_items = anonymous["items"].as_array().unwrap();
    assert_eq!(public_items.len(), 1);
    assert_eq!(public_items[0]["name"], "Public list");

    let owner = body_json(
        call(
            &pool,
            "GET",
            "/api/v1/users/nel/playlists",
            Some(cookie),
            None,
        )
        .await,
    )
    .await;
    assert_eq!(owner["items"].as_array().unwrap().len(), 1);
}
