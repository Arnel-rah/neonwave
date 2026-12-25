mod common;

use auralus_api::domain::interop;
use axum::{
    Router,
    body::{Body, to_bytes},
    http::{Request, StatusCode},
};
use chrono::Utc;
use common::{body_json, request, seed_user, session_cookie, test_app};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

async fn create_token(app: &Router, cookie: &str, label: Option<&str>) -> Value {
    let body = match label {
        Some(label) => json!({ "label": label }).to_string(),
        None => "{}".to_owned(),
    };
    let response = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/me/listenbrainz/tokens",
            Some(cookie.to_owned()),
            Some(&body),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::CREATED);
    body_json(response).await
}

fn lb_request(method: &str, uri: &str, token: Option<&str>, body: Option<Value>) -> Request<Body> {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(token) = token {
        builder = builder.header("authorization", format!("Token {token}"));
    }
    match body {
        Some(body) => builder
            .header("content-type", "application/json")
            .body(Body::from(body.to_string()))
            .unwrap(),
        None => builder.body(Body::empty()).unwrap(),
    }
}

async fn validate(app: &Router, token: &str) -> Value {
    let response = app
        .clone()
        .oneshot(lb_request(
            "GET",
            &format!("/1/validate-token?token={token}"),
            None,
            None,
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    body_json(response).await
}

async fn scrobble_by_title(
    pool: &PgPool,
    user_id: i64,
    title: &str,
) -> (String, Option<String>, bool, i32) {
    sqlx::query_as(
        "SELECT s.source, s.external_id, s.is_private, s.listened_s \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 AND t.title = $2",
    )
    .bind(user_id)
    .bind(title)
    .fetch_one(pool)
    .await
    .unwrap()
}

fn recent_titles(body: &Value) -> Vec<String> {
    let mut titles = body["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["title"].as_str().unwrap().to_owned())
        .collect::<Vec<_>>();
    titles.sort();
    titles
}

async fn get_json(app: &Router, uri: &str, cookie: Option<&str>) -> (StatusCode, Value) {
    let response = app
        .clone()
        .oneshot(request("GET", uri, cookie.map(str::to_owned), None))
        .await
        .unwrap();
    let status = response.status();
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    let body = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap()
    };
    (status, body)
}

#[sqlx::test]
async fn listenbrainz_tokens_are_listed_hashed_validated_and_revoked(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    let app = test_app(pool.clone());
    let cookie = session_cookie(&pool, nel).await;
    let yumei_cookie = session_cookie(&pool, yumei).await;

    let unauthorized = app
        .clone()
        .oneshot(request("GET", "/api/v1/me/listenbrainz/tokens", None, None))
        .await
        .unwrap();
    assert_eq!(unauthorized.status(), StatusCode::UNAUTHORIZED);

    let first = create_token(&app, &cookie, None).await;
    assert_eq!(first["label"], "ListenBrainz");
    let token = first["token"].as_str().unwrap();
    assert!(token.starts_with("nw_lb_"));
    assert_eq!(token.len(), 70);
    assert_eq!(first["token_prefix"].as_str().unwrap(), &token[..12]);
    assert!(first["last_used_at"].is_null());

    let stored_hash: Vec<u8> =
        sqlx::query_scalar("SELECT token_hash FROM listenbrainz_tokens WHERE id = $1")
            .bind(first["id"].as_i64().unwrap())
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(stored_hash, interop::hash_token(token));

    let second = create_token(&app, &cookie, Some("  Laptop  ")).await;
    assert_eq!(second["label"], "Laptop");

    let list = app
        .clone()
        .oneshot(request(
            "GET",
            "/api/v1/me/listenbrainz/tokens",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(list.status(), StatusCode::OK);
    let list = body_json(list).await;
    assert_eq!(list["items"].as_array().unwrap().len(), 2);
    assert_eq!(list["items"][0]["label"], "Laptop");
    assert!(list["items"][0].get("token").is_none());
    assert!(list["items"][0].get("token_hash").is_none());

    let valid_query = validate(&app, token).await;
    assert_eq!(valid_query["valid"], true);
    assert_eq!(valid_query["user_name"], "nel");

    let valid_header = app
        .clone()
        .oneshot(lb_request("GET", "/1/validate-token", Some(token), None))
        .await
        .unwrap();
    assert_eq!(valid_header.status(), StatusCode::OK);
    let valid_header = body_json(valid_header).await;
    assert_eq!(valid_header["valid"], true);
    assert_eq!(valid_header["user_name"], "nel");

    let invalid = validate(&app, "nw_lb_invalid").await;
    assert_eq!(invalid["valid"], false);
    assert!(invalid.get("user_name").is_none());

    let missing = app
        .clone()
        .oneshot(lb_request("GET", "/1/validate-token", None, None))
        .await
        .unwrap();
    assert_eq!(missing.status(), StatusCode::BAD_REQUEST);
    let missing = body_json(missing).await;
    assert_eq!(missing["code"], 400);
    assert_eq!(missing["error"], "No token sent.");

    let yumei_token = create_token(&app, &yumei_cookie, None).await;
    let forbidden_delete = app
        .clone()
        .oneshot(request(
            "DELETE",
            &format!(
                "/api/v1/me/listenbrainz/tokens/{}",
                yumei_token["id"].as_i64().unwrap()
            ),
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(forbidden_delete.status(), StatusCode::NOT_FOUND);
    assert_eq!(
        validate(&app, yumei_token["token"].as_str().unwrap()).await["valid"],
        true
    );

    let deleted = app
        .clone()
        .oneshot(request(
            "DELETE",
            &format!(
                "/api/v1/me/listenbrainz/tokens/{}",
                second["id"].as_i64().unwrap()
            ),
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(deleted.status(), StatusCode::NO_CONTENT);
    assert_eq!(
        validate(&app, second["token"].as_str().unwrap()).await["valid"],
        false
    );

    let deleted_again = app
        .clone()
        .oneshot(request(
            "DELETE",
            &format!(
                "/api/v1/me/listenbrainz/tokens/{}",
                second["id"].as_i64().unwrap()
            ),
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(deleted_again.status(), StatusCode::NOT_FOUND);
    assert_eq!(validate(&app, token).await["valid"], true);
}

#[sqlx::test]
async fn listenbrainz_submissions_scrobble_once_and_respect_import_privacy(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let yumei = seed_user(&pool, 2, "yumei").await;
    sqlx::query("INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2)")
        .bind(yumei)
        .bind(nel)
        .execute(&pool)
        .await
        .unwrap();
    let app = test_app(pool.clone());
    let cookie = session_cookie(&pool, nel).await;
    let yumei_cookie = session_cookie(&pool, yumei).await;
    let token = create_token(&app, &cookie, None).await["token"]
        .as_str()
        .unwrap()
        .to_owned();

    let now = Utc::now();
    let app_scrobble = json!({
        "track": {
            "number": "",
            "title": "App Track",
            "artist": "App Artist",
            "subtitle": null,
            "album": "App Album",
            "year": null,
            "duration_s": 200,
            "cover_url": null
        },
        "played_at": now,
        "listened_s": 120
    });
    let response = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/scrobbles",
            Some(cookie.clone()),
            Some(&app_scrobble.to_string()),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::CREATED);

    let base_timestamp = now.timestamp() - 3600;
    let single = json!({
        "listen_type": "single",
        "payload": [{
            "listened_at": base_timestamp,
            "track_metadata": {
                "artist_name": "Radiohead",
                "track_name": "Karma Police",
                "release_name": "OK Computer",
                "additional_info": { "duration_ms": 238_000 }
            }
        }]
    });
    let response = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            Some(&token),
            Some(single.clone()),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await, json!({ "status": "ok" }));

    let (source, external_id, is_private, listened_s) =
        scrobble_by_title(&pool, nel, "Karma Police").await;
    assert_eq!(source, "listenbrainz");
    assert_eq!(
        external_id.as_deref(),
        Some(format!("{base_timestamp}:radiohead:karma police").as_str())
    );
    assert!(is_private);
    assert_eq!(listened_s, 238);

    let last_used_at: Option<chrono::DateTime<Utc>> =
        sqlx::query_scalar("SELECT last_used_at FROM listenbrainz_tokens LIMIT 1")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert!(last_used_at.is_some());

    let duplicate = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            Some(&token),
            Some(single),
        ))
        .await
        .unwrap();
    assert_eq!(duplicate.status(), StatusCode::OK);
    let lb_count: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM scrobbles WHERE user_id = $1 AND source = 'listenbrainz'",
    )
    .bind(nel)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(lb_count, 1);

    let batch = json!({
        "listen_type": "import",
        "payload": [
            {
                "listened_at": base_timestamp - 100,
                "track_metadata": {
                    "artist_name": "Radiohead",
                    "track_name": "Lucky",
                    "release_name": "OK Computer",
                    "additional_info": { "duration_ms": 200_000, "duration_played_ms": 100_000 }
                }
            },
            {
                "listened_at": base_timestamp - 200,
                "track_metadata": {
                    "artist_name": "Radiohead",
                    "track_name": "Creep",
                    "additional_info": { "duration_ms": 20_000 }
                }
            },
            {
                "listened_at": base_timestamp - 300,
                "track_metadata": {
                    "artist_name": "Radiohead",
                    "track_name": "No Surprises",
                    "additional_info": { "duration": 250 }
                }
            }
        ]
    });
    let response = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            Some(&token),
            Some(batch),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["status"], "ok");

    assert_eq!(
        scrobble_by_title(&pool, nel, "Lucky").await,
        (
            "listenbrainz".to_owned(),
            Some(format!("{}:radiohead:lucky", base_timestamp - 100)),
            true,
            100
        )
    );
    assert_eq!(scrobble_by_title(&pool, nel, "No Surprises").await.3, 250);
    let creep_count: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM scrobbles s JOIN tracks t ON t.id = s.track_id WHERE t.title = 'Creep'",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(creep_count, 0);

    let export = app
        .clone()
        .oneshot(request(
            "GET",
            "/api/v1/me/export",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(export.status(), StatusCode::OK);
    let export = body_json(export).await;
    assert_eq!(export["schema_version"], "1.1");
    assert_eq!(export["user"]["imports_private"], true);
    let exported = export["scrobbles"].as_array().unwrap();
    assert_eq!(exported.len(), 4);
    let app_export = exported
        .iter()
        .find(|scrobble| scrobble["title"] == "App Track")
        .unwrap();
    assert_eq!(app_export["source"], "app");
    assert_eq!(app_export["is_private"], false);
    let lb_export = exported
        .iter()
        .find(|scrobble| scrobble["title"] == "Karma Police")
        .unwrap();
    assert_eq!(lb_export["source"], "listenbrainz");
    assert_eq!(lb_export["is_private"], true);

    let (_, public_recent) = get_json(&app, "/api/v1/users/nel/recent?limit=50", None).await;
    assert_eq!(recent_titles(&public_recent), vec!["App Track"]);
    let (_, owner_recent) =
        get_json(&app, "/api/v1/users/nel/recent?limit=50", Some(&cookie)).await;
    assert_eq!(
        recent_titles(&owner_recent),
        vec!["App Track", "Karma Police", "Lucky", "No Surprises"]
    );

    let (_, public_stats) = get_json(&app, "/api/v1/users/nel/stats?period=all", None).await;
    assert_eq!(public_stats["scrobbles"], 1);
    let (_, owner_stats) =
        get_json(&app, "/api/v1/users/nel/stats?period=all", Some(&cookie)).await;
    assert_eq!(owner_stats["scrobbles"], 4);

    let (_, public_activity) = get_json(&app, "/api/v1/users/nel/activity", None).await;
    let public_activity_total: i64 = public_activity["days"]
        .as_array()
        .unwrap()
        .iter()
        .map(|day| day["scrobbles"].as_i64().unwrap())
        .sum();
    assert_eq!(public_activity_total, 1);
    let (_, owner_activity) = get_json(&app, "/api/v1/users/nel/activity", Some(&cookie)).await;
    let owner_activity_total: i64 = owner_activity["days"]
        .as_array()
        .unwrap()
        .iter()
        .map(|day| day["scrobbles"].as_i64().unwrap())
        .sum();
    assert_eq!(owner_activity_total, 4);

    let (_, public_wrapped) = get_json(&app, "/api/v1/users/nel/wrapped", None).await;
    assert_eq!(public_wrapped["scrobbles"], 1);
    let (_, owner_wrapped) = get_json(&app, "/api/v1/users/nel/wrapped", Some(&cookie)).await;
    assert_eq!(owner_wrapped["scrobbles"], 4);

    let (_, public_trends) = get_json(&app, "/api/v1/discover/trends", None).await;
    assert_eq!(public_trends["scrobbles"], 1);
    assert_eq!(public_trends["top_artists"][0]["artist"], "App Artist");
    let (_, public_feed) = get_json(&app, "/api/v1/feed", Some(&yumei_cookie)).await;
    assert_eq!(
        recent_titles(&json!({ "items": public_feed["items"] })),
        vec!["App Track"]
    );

    let patched = app
        .clone()
        .oneshot(request(
            "PATCH",
            "/api/v1/me",
            Some(cookie.clone()),
            Some(r#"{"imports_private":false}"#),
        ))
        .await
        .unwrap();
    assert_eq!(patched.status(), StatusCode::OK);
    let patched = body_json(patched).await;
    assert_eq!(patched["imports_private"], false);
    assert_eq!(patched["is_public"], true);
    let private_lb_rows: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM scrobbles WHERE user_id = $1 AND source = 'listenbrainz' AND is_private",
    )
    .bind(nel)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(private_lb_rows, 0);
    let private_app_rows: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM scrobbles WHERE user_id = $1 AND source = 'app' AND is_private",
    )
    .bind(nel)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(private_app_rows, 0);

    let (_, public_recent) = get_json(&app, "/api/v1/users/nel/recent?limit=50", None).await;
    assert_eq!(
        recent_titles(&public_recent),
        vec!["App Track", "Karma Police", "Lucky", "No Surprises"]
    );
    let (_, public_stats) = get_json(&app, "/api/v1/users/nel/stats?period=all", None).await;
    assert_eq!(public_stats["scrobbles"], 4);
    let (_, public_trends) = get_json(&app, "/api/v1/discover/trends", None).await;
    assert_eq!(public_trends["scrobbles"], 4);
    assert_eq!(public_trends["top_artists"][0]["artist"], "Radiohead");
    assert_eq!(public_trends["top_artists"][0]["plays"], 3);
    let (_, feed) = get_json(&app, "/api/v1/feed", Some(&yumei_cookie)).await;
    assert_eq!(
        recent_titles(&json!({ "items": feed["items"] })),
        vec!["App Track", "Karma Police", "Lucky", "No Surprises"]
    );

    let patched = app
        .clone()
        .oneshot(request(
            "PATCH",
            "/api/v1/me",
            Some(cookie.clone()),
            Some(r#"{"imports_private":true}"#),
        ))
        .await
        .unwrap();
    assert_eq!(patched.status(), StatusCode::OK);
    assert_eq!(body_json(patched).await["imports_private"], true);
    let private_lb_rows: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM scrobbles WHERE user_id = $1 AND source = 'listenbrainz' AND is_private",
    )
    .bind(nel)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(private_lb_rows, 3);
    let (_, public_recent) = get_json(&app, "/api/v1/users/nel/recent?limit=50", None).await;
    assert_eq!(recent_titles(&public_recent), vec!["App Track"]);

    let malformed = app
        .clone()
        .oneshot(lb_request("POST", "/1/submit-listens", Some(&token), None))
        .await
        .unwrap();
    assert_eq!(malformed.status(), StatusCode::BAD_REQUEST);
    assert_eq!(body_json(malformed).await["code"], 400);

    let unauthorized = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            None,
            Some(json!({ "listen_type": "single", "payload": [] })),
        ))
        .await
        .unwrap();
    assert_eq!(unauthorized.status(), StatusCode::UNAUTHORIZED);
    let unauthorized = body_json(unauthorized).await;
    assert_eq!(unauthorized["code"], 401);
    assert_eq!(unauthorized["error"], "Missing authorization token.");

    let invalid_token = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            Some("nw_lb_invalid"),
            Some(json!({ "listen_type": "single", "payload": [] })),
        ))
        .await
        .unwrap();
    assert_eq!(invalid_token.status(), StatusCode::UNAUTHORIZED);

    let invalid_envelope = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            Some(&token),
            Some(json!({ "listen_type": "single", "payload": [] })),
        ))
        .await
        .unwrap();
    assert_eq!(invalid_envelope.status(), StatusCode::BAD_REQUEST);
    assert_eq!(body_json(invalid_envelope).await["code"], 400);

    let future = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            Some(&token),
            Some(json!({
                "listen_type": "single",
                "payload": [{
                    "listened_at": Utc::now().timestamp() + 3600,
                    "track_metadata": {
                        "artist_name": "Radiohead",
                        "track_name": "Future",
                        "additional_info": { "duration": 200 }
                    }
                }]
            })),
        ))
        .await
        .unwrap();
    assert_eq!(future.status(), StatusCode::BAD_REQUEST);
    assert_eq!(body_json(future).await["code"], 400);
    let total: i64 = sqlx::query_scalar("SELECT count(*) FROM scrobbles WHERE user_id = $1")
        .bind(nel)
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(total, 4);
}

#[sqlx::test]
async fn listenbrainz_playing_now_respects_import_privacy_and_app_now_playing_stays_public(
    pool: PgPool,
) {
    let nel = seed_user(&pool, 1, "nel").await;
    seed_user(&pool, 2, "yumei").await;
    let app = test_app(pool.clone());
    let cookie = session_cookie(&pool, nel).await;
    let token = create_token(&app, &cookie, None).await["token"]
        .as_str()
        .unwrap()
        .to_owned();

    let playing_now = json!({
        "listen_type": "playing_now",
        "payload": [{
            "track_metadata": {
                "artist_name": "Radiohead",
                "track_name": "Karma Police",
                "additional_info": { "duration_ms": 238_000 }
            }
        }]
    });
    let response = app
        .clone()
        .oneshot(lb_request(
            "POST",
            "/1/submit-listens",
            Some(&token),
            Some(playing_now),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(body_json(response).await["status"], "ok");

    let (is_private, source): (bool, String) =
        sqlx::query_as("SELECT is_private, source FROM now_playing WHERE user_id = $1")
            .bind(nel)
            .fetch_one(&pool)
            .await
            .unwrap();
    assert!(is_private);
    assert_eq!(source, "listenbrainz");

    let (status, _) = get_json(&app, "/api/v1/users/nel/nowplaying", None).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    let (status, body) = get_json(&app, "/api/v1/users/nel/nowplaying", Some(&cookie)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["title"], "Karma Police");

    let patched = app
        .clone()
        .oneshot(request(
            "PATCH",
            "/api/v1/me",
            Some(cookie.clone()),
            Some(r#"{"imports_private":false}"#),
        ))
        .await
        .unwrap();
    assert_eq!(patched.status(), StatusCode::OK);
    let (status, body) = get_json(&app, "/api/v1/users/nel/nowplaying", None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["title"], "Karma Police");

    let app_now_playing = json!({
        "track": {
            "number": "",
            "title": "App Now",
            "artist": "App Artist",
            "subtitle": null,
            "album": "App Album",
            "year": null,
            "duration_s": 200,
            "cover_url": null
        }
    });
    let response = app
        .clone()
        .oneshot(request(
            "PUT",
            "/api/v1/now-playing",
            Some(cookie.clone()),
            Some(&app_now_playing.to_string()),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::NO_CONTENT);

    let patched = app
        .clone()
        .oneshot(request(
            "PATCH",
            "/api/v1/me",
            Some(cookie.clone()),
            Some(r#"{"imports_private":true}"#),
        ))
        .await
        .unwrap();
    assert_eq!(patched.status(), StatusCode::OK);
    let (status, body) = get_json(&app, "/api/v1/users/nel/nowplaying", None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["title"], "App Now");
}
