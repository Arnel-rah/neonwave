mod common;

use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
};

use axum::{
    Json, Router,
    extract::{Query, State},
    http::StatusCode,
    routing::get,
};
use chrono::{DateTime, Utc};
use common::{body_json, request, seed_user, session_cookie, test_app_with_lastfm};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

type LastFmResponder = Arc<dyn Fn(&HashMap<String, String>) -> (StatusCode, Value) + Send + Sync>;

#[derive(Clone)]
struct MockState {
    requests: Arc<Mutex<Vec<HashMap<String, String>>>>,
    responder: LastFmResponder,
}

async fn mock_handler(
    State(state): State<MockState>,
    Query(params): Query<HashMap<String, String>>,
) -> (StatusCode, Json<Value>) {
    state.requests.lock().unwrap().push(params.clone());
    let (status, body) = (state.responder)(&params);
    (status, Json(body))
}

async fn spawn_lastfm_mock(
    responder: LastFmResponder,
) -> (String, Arc<Mutex<Vec<HashMap<String, String>>>>) {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let requests = Arc::new(Mutex::new(Vec::new()));
    let state = MockState {
        requests: requests.clone(),
        responder,
    };
    let app = Router::new()
        .route("/2.0/", get(mock_handler))
        .with_state(state);
    tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (format!("http://{address}/2.0/"), requests)
}

fn fm_track(
    artist: &str,
    title: &str,
    album: &str,
    uts: i64,
    image: Option<&str>,
    now_playing: bool,
) -> Value {
    let images = match image {
        Some(url) => json!([
            { "size": "small", "#text": format!("{url}?small") },
            { "size": "extralarge", "#text": url }
        ]),
        None => json!([]),
    };
    let mut track = json!({
        "artist": { "#text": artist, "mbid": "" },
        "name": title,
        "album": { "#text": album },
        "image": images,
        "date": { "uts": uts.to_string() },
        "@attr": {}
    });
    if now_playing {
        track.as_object_mut().unwrap().remove("date");
        track["@attr"] = json!({ "nowplaying": "true" });
    }
    track
}

fn recent_page(tracks: Vec<Value>, page: u32, total_pages: u32) -> Value {
    json!({
        "recenttracks": {
            "track": tracks,
            "@attr": {
                "page": page.to_string(),
                "totalPages": total_pages.to_string()
            }
        }
    })
}

fn track_info(duration_ms: &str, album: &str, image: Option<&str>) -> Value {
    let mut album_json = json!({ "title": album });
    album_json["image"] = match image {
        Some(url) => json!([{ "size": "mega", "#text": url }]),
        None => json!([]),
    };
    json!({
        "track": {
            "duration": duration_ms,
            "album": album_json
        }
    })
}

fn recent_request_json(limit: u32, before: Option<DateTime<Utc>>) -> String {
    match before {
        Some(before) => json!({ "limit": limit, "before": before }).to_string(),
        None => json!({ "limit": limit }).to_string(),
    }
}

async fn scrobble_row(
    pool: &PgPool,
    user_id: i64,
    title: &str,
) -> (
    String,
    Option<String>,
    bool,
    i32,
    String,
    Option<String>,
    i32,
) {
    sqlx::query_as(
        "SELECT s.source, s.external_id, s.is_private, s.listened_s, \
                t.album, t.cover_url, t.duration_s \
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

#[sqlx::test]
async fn lastfm_import_sync_deduplicates_stores_metadata_and_respects_privacy(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    seed_user(&pool, 2, "yumei").await;
    let base = Utc::now().timestamp() - 7200;
    let mock_base = base;
    let responder: LastFmResponder = Arc::new(move |params| {
        let method = params.get("method").map(String::as_str).unwrap_or("");
        match method {
            "user.getRecentTracks" => {
                if params.contains_key("from") {
                    (
                        StatusCode::OK,
                        recent_page(
                            vec![
                                fm_track(
                                    "Sync Artist",
                                    "Sync Song",
                                    "Sync Album",
                                    mock_base + 300,
                                    Some("https://example.com/sync.jpg"),
                                    false,
                                ),
                                fm_track(
                                    "New Artist",
                                    "New Song",
                                    "New Album",
                                    mock_base + 200,
                                    Some("https://example.com/new.jpg"),
                                    false,
                                ),
                            ],
                            1,
                            1,
                        ),
                    )
                } else if params.contains_key("to") {
                    (
                        StatusCode::OK,
                        recent_page(
                            vec![fm_track(
                                "Ancient Artist",
                                "Ancient Song",
                                "",
                                mock_base - 100,
                                None,
                                false,
                            )],
                            1,
                            2,
                        ),
                    )
                } else {
                    (
                        StatusCode::OK,
                        recent_page(
                            vec![
                                fm_track(
                                    "New Artist",
                                    "New Song",
                                    "New Album",
                                    mock_base + 200,
                                    Some("https://example.com/new.jpg"),
                                    false,
                                ),
                                fm_track(
                                    "Now Playing Artist",
                                    "Now Playing Song",
                                    "",
                                    mock_base + 250,
                                    None,
                                    true,
                                ),
                                fm_track(
                                    "Missing Artist",
                                    "Missing Song",
                                    "",
                                    mock_base + 150,
                                    None,
                                    false,
                                ),
                                fm_track(
                                    "Old Artist",
                                    "Old Song",
                                    "",
                                    mock_base + 100,
                                    None,
                                    false,
                                ),
                            ],
                            1,
                            4,
                        ),
                    )
                }
            }
            "track.getInfo" => {
                let artist = params.get("artist").map(String::as_str).unwrap_or("");
                let title = params.get("track").map(String::as_str).unwrap_or("");
                let response = match (artist, title) {
                    ("New Artist", "New Song") => track_info(
                        "238000",
                        "Info Album",
                        Some("https://example.com/info-new.jpg"),
                    ),
                    ("Old Artist", "Old Song") => track_info(
                        "180000",
                        "Info Album",
                        Some("https://example.com/info-old.jpg"),
                    ),
                    ("Ancient Artist", "Ancient Song") => {
                        track_info("200000", "Ancient Album", None)
                    }
                    ("Sync Artist", "Sync Song") => track_info("210000", "Sync Album", None),
                    ("Missing Artist", "Missing Song") => track_info("0", "", None),
                    _ => json!({ "error": 6, "message": "Track not found" }),
                };
                (StatusCode::OK, response)
            }
            _ => (
                StatusCode::BAD_REQUEST,
                json!({ "error": 1, "message": "Unknown method" }),
            ),
        }
    });
    let (lastfm_url, requests) = spawn_lastfm_mock(responder).await;
    let app = test_app_with_lastfm(
        pool.clone(),
        "http://localhost:1420",
        false,
        Some("test-key"),
        &lastfm_url,
    );
    let cookie = session_cookie(&pool, nel).await;

    let status = app
        .clone()
        .oneshot(request(
            "GET",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(status.status(), StatusCode::OK);
    let status = body_json(status).await;
    assert_eq!(status["configured"], true);
    assert!(status["connection"].is_null());
    assert_eq!(status["imported_scrobbles"], 0);

    let invalid_connect = app
        .clone()
        .oneshot(request(
            "PUT",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            Some(r#"{"username":"bad name"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(invalid_connect.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let connect = app
        .clone()
        .oneshot(request(
            "PUT",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            Some(r#"{"username":"nel-fm"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(connect.status(), StatusCode::OK);
    let connect = body_json(connect).await;
    assert_eq!(connect["connection"]["lastfm_username"], "nel-fm");
    assert!(connect["connection"]["newest_played_at"].is_null());

    let import = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/lastfm/import",
            Some(cookie.clone()),
            Some(&recent_request_json(3, None)),
        ))
        .await
        .unwrap();
    assert_eq!(import.status(), StatusCode::OK);
    let import = body_json(import).await;
    assert_eq!(import["fetched"], 3);
    assert_eq!(import["imported"], 2);
    assert_eq!(import["duplicates"], 0);
    assert_eq!(import["skipped"], 1);
    let next_before = DateTime::parse_from_rfc3339(import["next_before"].as_str().unwrap())
        .unwrap()
        .timestamp();
    assert_eq!(next_before, base + 99);

    let new_song = scrobble_row(&pool, nel, "New Song").await;
    assert_eq!(new_song.0, "lastfm");
    assert_eq!(
        new_song.1.as_deref(),
        Some(format!("{}:new artist:new song", base + 200).as_str())
    );
    assert!(new_song.2);
    assert_eq!(new_song.3, 238);
    assert_eq!(new_song.4, "New Album");
    assert_eq!(new_song.5.as_deref(), Some("https://example.com/new.jpg"));
    assert_eq!(new_song.6, 238);

    let old_song = scrobble_row(&pool, nel, "Old Song").await;
    assert_eq!(old_song.3, 180);
    assert_eq!(old_song.4, "Info Album");
    assert_eq!(
        old_song.5.as_deref(),
        Some("https://example.com/info-old.jpg")
    );
    let missing_count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM tracks WHERE title = 'Missing Song'")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(missing_count, 0);
    let now_playing_count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM tracks WHERE title = 'Now Playing Song'")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(now_playing_count, 0);

    let status = app
        .clone()
        .oneshot(request(
            "GET",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    let status = body_json(status).await;
    assert_eq!(status["imported_scrobbles"], 2);
    assert_eq!(
        DateTime::parse_from_rfc3339(status["connection"]["newest_played_at"].as_str().unwrap())
            .unwrap()
            .timestamp(),
        base + 200
    );
    assert_eq!(
        DateTime::parse_from_rfc3339(status["connection"]["oldest_played_at"].as_str().unwrap())
            .unwrap()
            .timestamp(),
        base + 100
    );
    assert!(status["connection"]["last_synced_at"].is_string());

    let (public_recent, owner_recent) = {
        let public = app
            .clone()
            .oneshot(request(
                "GET",
                "/api/v1/users/nel/recent?limit=50",
                None,
                None,
            ))
            .await
            .unwrap();
        let owner = app
            .clone()
            .oneshot(request(
                "GET",
                "/api/v1/users/nel/recent?limit=50",
                Some(cookie.clone()),
                None,
            ))
            .await
            .unwrap();
        (
            recent_titles(&body_json(public).await),
            recent_titles(&body_json(owner).await),
        )
    };
    assert!(public_recent.is_empty());
    assert_eq!(owner_recent, vec!["New Song", "Old Song"]);

    let before = DateTime::from_timestamp(base + 99, 0).unwrap();
    let older = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/lastfm/import",
            Some(cookie.clone()),
            Some(&recent_request_json(3, Some(before))),
        ))
        .await
        .unwrap();
    assert_eq!(older.status(), StatusCode::OK);
    let older = body_json(older).await;
    assert_eq!(older["fetched"], 1);
    assert_eq!(older["imported"], 1);
    assert_eq!(older["duplicates"], 0);
    assert_eq!(older["skipped"], 0);
    assert!(older.get("next_before").is_none());

    let duplicate = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/lastfm/import",
            Some(cookie.clone()),
            Some(&recent_request_json(3, None)),
        ))
        .await
        .unwrap();
    assert_eq!(duplicate.status(), StatusCode::OK);
    let duplicate = body_json(duplicate).await;
    assert_eq!(duplicate["fetched"], 3);
    assert_eq!(duplicate["imported"], 0);
    assert_eq!(duplicate["duplicates"], 2);
    assert_eq!(duplicate["skipped"], 1);

    {
        let requests = requests.lock().unwrap();
        let first_recent = requests
            .iter()
            .find(|params| {
                params.get("method").map(String::as_str) == Some("user.getRecentTracks")
                    && !params.contains_key("to")
                    && !params.contains_key("from")
            })
            .unwrap();
        assert_eq!(first_recent.get("user").map(String::as_str), Some("nel-fm"));
        assert_eq!(
            first_recent.get("api_key").map(String::as_str),
            Some("test-key")
        );
        assert_eq!(first_recent.get("limit").map(String::as_str), Some("3"));
        let older_recent = requests
            .iter()
            .find(|params| params.get("to").is_some())
            .unwrap();
        assert_eq!(
            older_recent.get("to").map(String::as_str),
            Some((base + 99).to_string().as_str())
        );
        let new_info_calls = requests
            .iter()
            .filter(|params| {
                params.get("method").map(String::as_str) == Some("track.getInfo")
                    && params.get("artist").map(String::as_str) == Some("New Artist")
                    && params.get("track").map(String::as_str) == Some("New Song")
            })
            .count();
        assert_eq!(new_info_calls, 1);
        assert!(requests.iter().all(|params| {
            params
                .values()
                .all(|value| !value.contains("test-key") || value == "test-key")
        }));
    }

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
    let public = app
        .clone()
        .oneshot(request(
            "GET",
            "/api/v1/users/nel/recent?limit=50",
            None,
            None,
        ))
        .await
        .unwrap();
    assert_eq!(
        recent_titles(&body_json(public).await),
        vec!["Ancient Song", "New Song", "Old Song"]
    );

    let sync = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/lastfm/sync",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(sync.status(), StatusCode::OK);
    let sync = body_json(sync).await;
    assert_eq!(sync["fetched"], 2);
    assert_eq!(sync["imported"], 1);
    assert_eq!(sync["duplicates"], 1);
    assert_eq!(sync["skipped"], 0);
    assert!(sync.get("next_before").is_none());

    let sync_song = scrobble_row(&pool, nel, "Sync Song").await;
    assert_eq!(sync_song.0, "lastfm");
    assert!(!sync_song.2);
    assert_eq!(sync_song.3, 210);
    assert_eq!(sync_song.4, "Sync Album");

    let status = app
        .clone()
        .oneshot(request(
            "GET",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    let status = body_json(status).await;
    assert_eq!(status["imported_scrobbles"], 4);
    assert_eq!(
        DateTime::parse_from_rfc3339(status["connection"]["newest_played_at"].as_str().unwrap())
            .unwrap()
            .timestamp(),
        base + 300
    );
    assert_eq!(
        DateTime::parse_from_rfc3339(status["connection"]["oldest_played_at"].as_str().unwrap())
            .unwrap()
            .timestamp(),
        base - 100
    );

    let public = app
        .clone()
        .oneshot(request(
            "GET",
            "/api/v1/users/nel/recent?limit=50",
            None,
            None,
        ))
        .await
        .unwrap();
    assert_eq!(
        recent_titles(&body_json(public).await),
        vec!["Ancient Song", "New Song", "Old Song", "Sync Song"]
    );

    {
        let requests = requests.lock().unwrap();
        let sync_recent = requests
            .iter()
            .find(|params| params.get("from").is_some())
            .unwrap();
        assert_eq!(
            sync_recent.get("from").map(String::as_str),
            Some((base + 200).to_string().as_str())
        );
    }
}

#[sqlx::test]
async fn lastfm_import_reports_missing_configuration_and_unknown_users(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;

    let unconfigured = test_app_with_lastfm(
        pool.clone(),
        "http://localhost:1420",
        false,
        None,
        "http://127.0.0.1:9/2.0/",
    );
    let connect = unconfigured
        .clone()
        .oneshot(request(
            "PUT",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            Some(r#"{"username":"nel-fm"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(connect.status(), StatusCode::OK);
    let connect = body_json(connect).await;
    assert_eq!(connect["configured"], false);
    assert_eq!(connect["connection"]["lastfm_username"], "nel-fm");

    let import = unconfigured
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/lastfm/import",
            Some(cookie.clone()),
            Some(r#"{"limit":10}"#),
        ))
        .await
        .unwrap();
    assert_eq!(import.status(), StatusCode::SERVICE_UNAVAILABLE);
    let import = body_json(import).await;
    assert_eq!(import["error"]["code"], "integration_not_configured");
    assert_eq!(
        import["error"]["message"],
        "Last.fm import is not configured on this server"
    );

    let disconnect = unconfigured
        .clone()
        .oneshot(request(
            "DELETE",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            None,
        ))
        .await
        .unwrap();
    assert_eq!(disconnect.status(), StatusCode::NO_CONTENT);

    let responder: LastFmResponder = Arc::new(|_| {
        (
            StatusCode::OK,
            json!({ "error": 6, "message": "User not found" }),
        )
    });
    let (lastfm_url, _) = spawn_lastfm_mock(responder).await;
    let configured = test_app_with_lastfm(
        pool.clone(),
        "http://localhost:1420",
        false,
        Some("super-secret-key"),
        &lastfm_url,
    );
    let connect = configured
        .clone()
        .oneshot(request(
            "PUT",
            "/api/v1/integrations/lastfm",
            Some(cookie.clone()),
            Some(r#"{"username":"ghost"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(connect.status(), StatusCode::OK);

    let import = configured
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/lastfm/import",
            Some(cookie.clone()),
            Some("{}"),
        ))
        .await
        .unwrap();
    assert_eq!(import.status(), StatusCode::NOT_FOUND);
    let import = body_json(import).await;
    assert_eq!(import["error"]["code"], "not_found");
    assert_eq!(import["error"]["message"], "Last.fm user not found");
    assert!(!import.to_string().contains("super-secret-key"));
}
