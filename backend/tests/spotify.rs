mod common;

use axum::http::StatusCode;
use chrono::{Duration, Utc};
use common::{body_json, request, seed_user, session_cookie, test_app};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

async fn spotify_rows(
    pool: &PgPool,
    user_id: i64,
) -> Vec<(String, bool, i32, i32, String, String)> {
    sqlx::query_as(
        "SELECT s.source, s.is_private, s.listened_s, t.duration_s, t.artist, t.title \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
         ORDER BY s.played_at",
    )
    .bind(user_id)
    .fetch_all(pool)
    .await
    .unwrap()
}

fn spotify_entries(valid_ts: &str) -> Value {
    json!([
        {
            "ts": valid_ts,
            "ms_played": 180000,
            "master_metadata_track_name": "New Song",
            "master_metadata_album_artist_name": "New Artist",
            "master_metadata_album_album_name": "New Album",
            "spotify_track_uri": "spotify:track:new"
        },
        {
            "ts": valid_ts,
            "ms_played": 180000,
            "master_metadata_track_name": "New Song",
            "master_metadata_album_artist_name": "New Artist",
            "master_metadata_album_album_name": "New Album",
            "spotify_track_uri": "spotify:track:new"
        },
        {
            "endTime": "2024-01-02 03:04",
            "artistName": "Old Artist",
            "trackName": "Old Song",
            "msPlayed": 210000
        },
        {
            "ts": valid_ts,
            "ms_played": 15000,
            "master_metadata_track_name": "Too Short",
            "master_metadata_album_artist_name": "Artist"
        },
        {
            "ts": valid_ts,
            "ms_played": 180000,
            "episode_name": "Podcast"
        },
        {
            "ts": (Utc::now() + Duration::hours(1)).to_rfc3339(),
            "ms_played": 180000,
            "master_metadata_track_name": "Future Song",
            "master_metadata_album_artist_name": "Artist"
        },
        {
            "ts": "2024-02-03T04:05:06Z",
            "ms_played": 200000,
            "master_metadata_track_name": "No Album",
            "master_metadata_album_artist_name": "Albumless"
        }
    ])
}

#[sqlx::test]
async fn spotify_import_parses_deduplicates_and_respects_privacy(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;
    let app = test_app(pool.clone());
    let valid_ts = (Utc::now() - Duration::hours(1)).to_rfc3339();
    let body = spotify_entries(&valid_ts).to_string();

    let response = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/spotify/import",
            Some(cookie.clone()),
            Some(&body),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let summary = body_json(response).await;
    assert_eq!(summary["fetched"], 7);
    assert_eq!(summary["imported"], 3);
    assert_eq!(summary["duplicates"], 1);
    assert_eq!(summary["skipped"], 3);

    let rows = spotify_rows(&pool, nel).await;
    assert_eq!(
        rows,
        vec![
            (
                "spotify".to_owned(),
                true,
                210,
                210,
                "Old Artist".to_owned(),
                "Old Song".to_owned()
            ),
            (
                "spotify".to_owned(),
                true,
                200,
                200,
                "Albumless".to_owned(),
                "No Album".to_owned()
            ),
            (
                "spotify".to_owned(),
                true,
                180,
                180,
                "New Artist".to_owned(),
                "New Song".to_owned()
            ),
        ]
    );

    let repeat = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/spotify/import",
            Some(cookie.clone()),
            Some(&body),
        ))
        .await
        .unwrap();
    assert_eq!(repeat.status(), StatusCode::OK);
    let summary = body_json(repeat).await;
    assert_eq!(summary["fetched"], 7);
    assert_eq!(summary["imported"], 0);
    assert_eq!(summary["duplicates"], 4);
    assert_eq!(summary["skipped"], 3);
    assert_eq!(spotify_rows(&pool, nel).await.len(), 3);

    sqlx::query("UPDATE users SET imports_private = FALSE WHERE id = $1")
        .bind(nel)
        .execute(&pool)
        .await
        .unwrap();
    let public_body = json!([{
        "ts": valid_ts,
        "ms_played": 190000,
        "master_metadata_track_name": "Public Song",
        "master_metadata_album_artist_name": "Public Artist"
    }])
    .to_string();
    let response = app
        .oneshot(request(
            "POST",
            "/api/v1/integrations/spotify/import",
            Some(cookie),
            Some(&public_body),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let rows = spotify_rows(&pool, nel).await;
    let public = rows.iter().find(|row| row.5 == "Public Song").unwrap();
    assert!(!public.1);
}

#[sqlx::test]
async fn spotify_import_rejects_invalid_files_and_bad_auth(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let cookie = session_cookie(&pool, nel).await;
    let app = test_app(pool);

    let response = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/spotify/import",
            None,
            Some("[]"),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);

    let response = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/integrations/spotify/import",
            Some(cookie.clone()),
            Some(r#"{"not":"an array"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        body_json(response).await["error"]["message"],
        "file is not a valid Spotify streaming history export"
    );

    let large_entries = serde_json::Value::Array(
        (0..300)
            .map(|index| {
                json!({
                    "ts": "2024-01-01T00:00:00Z",
                    "ms_played": 1000,
                    "master_metadata_track_name": format!("Skipped song number {index} with a long title to grow the upload"),
                    "master_metadata_album_artist_name": "Skipped Artist"
                })
            })
            .collect(),
    )
    .to_string();
    assert!(large_entries.len() > 16 * 1024);
    let response = app
        .oneshot(request(
            "POST",
            "/api/v1/integrations/spotify/import",
            Some(cookie),
            Some(&large_entries),
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let summary = body_json(response).await;
    assert_eq!(summary["fetched"], 300);
    assert_eq!(summary["skipped"], 300);
}
