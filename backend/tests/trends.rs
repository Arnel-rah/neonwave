mod common;

use axum::{
    body::Body,
    http::{Response, StatusCode},
};
use common::{body_json, request, seed_user, test_app};
use sqlx::PgPool;
use tower::ServiceExt;

async fn get(pool: &PgPool, uri: &str) -> Response<Body> {
    test_app(pool.clone())
        .oneshot(request("GET", uri, None, None))
        .await
        .unwrap()
}

async fn seed_scrobble(
    pool: &PgPool,
    user_id: i64,
    title: &str,
    artist: &str,
    album: &str,
    cover_url: Option<&str>,
    minutes_ago: i32,
) {
    sqlx::query(
        "WITH t AS ( \
           INSERT INTO tracks (title, artist, album, duration_s, cover_url) \
           VALUES ($2, $3, $4, 200, $5) \
           ON CONFLICT (title, artist, album) WHERE source = 'catalog' DO UPDATE \
             SET cover_url = COALESCE(tracks.cover_url, EXCLUDED.cover_url) \
           RETURNING id \
         ) \
         INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         SELECT $1::bigint, t.id, now() - make_interval(mins => $6), 100 FROM t",
    )
    .bind(user_id)
    .bind(title)
    .bind(artist)
    .bind(album)
    .bind(cover_url)
    .bind(minutes_ago)
    .execute(pool)
    .await
    .unwrap();
}

#[sqlx::test]
async fn trends_rank_public_scrobbles_for_the_selected_period(pool: PgPool) {
    let nel = seed_user(&pool, 1, "nel").await;
    let arya = seed_user(&pool, 2, "arya").await;
    let ghost = seed_user(&pool, 3, "ghost").await;
    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(ghost)
        .execute(&pool)
        .await
        .unwrap();

    for minutes_ago in [10, 20] {
        seed_scrobble(
            &pool,
            nel,
            "Song A",
            "Artist A",
            "Album A",
            Some("https://example.com/album-a.jpg"),
            minutes_ago,
        )
        .await;
    }
    seed_scrobble(
        &pool,
        arya,
        "Song A",
        "Artist A",
        "Album A",
        Some("https://example.com/album-a.jpg"),
        30,
    )
    .await;
    seed_scrobble(&pool, nel, "Song B", "Artist B", "Album B", None, 40).await;
    seed_scrobble(
        &pool,
        nel,
        "Song B",
        "Artist B",
        "Album B",
        None,
        20 * 24 * 60,
    )
    .await;
    for index in 0..10 {
        seed_scrobble(
            &pool,
            ghost,
            "Secret",
            "Artist Z",
            "Album Z",
            Some("https://example.com/secret.jpg"),
            50 + index,
        )
        .await;
    }

    let week = body_json(get(&pool, "/api/v1/discover/trends").await).await;
    assert_eq!(week["period"], "week");
    assert_eq!(week["scrobbles"], 4);
    assert_eq!(week["listeners"], 2);
    assert_eq!(week["artists"], 2);
    assert_eq!(week["albums"], 2);

    let artists = week["top_artists"].as_array().unwrap();
    assert_eq!(artists.len(), 2);
    assert_eq!(artists[0]["artist"], "Artist A");
    assert_eq!(artists[0]["plays"], 3);
    assert_eq!(artists[0]["listeners"], 2);
    assert_eq!(artists[0]["minutes"], 5);
    assert_eq!(artists[1]["artist"], "Artist B");
    assert_eq!(artists[1]["plays"], 1);

    let albums = week["top_albums"].as_array().unwrap();
    assert_eq!(albums.len(), 2);
    assert_eq!(albums[0]["album"], "Album A");
    assert_eq!(albums[0]["artist"], "Artist A");
    assert_eq!(albums[0]["plays"], 3);
    assert_eq!(albums[0]["listeners"], 2);
    assert_eq!(albums[0]["minutes"], 5);
    assert_eq!(albums[0]["cover_url"], "https://example.com/album-a.jpg");
    assert_eq!(albums[1]["album"], "Album B");

    let tracks = week["top_tracks"].as_array().unwrap();
    assert_eq!(tracks.len(), 2);
    assert_eq!(tracks[0]["title"], "Song A");
    assert_eq!(tracks[0]["artist"], "Artist A");
    assert_eq!(tracks[0]["plays"], 3);
    assert_eq!(tracks[0]["listeners"], 2);
    assert_eq!(tracks[0]["cover_url"], "https://example.com/album-a.jpg");
    assert_eq!(tracks[1]["title"], "Song B");
    assert_eq!(tracks[1]["plays"], 1);

    let serialized = week.to_string();
    assert!(!serialized.contains("Secret"));
    assert!(!serialized.contains("Artist Z"));

    let month = body_json(get(&pool, "/api/v1/discover/trends?period=month").await).await;
    assert_eq!(month["period"], "month");
    assert_eq!(month["scrobbles"], 5);
    assert_eq!(month["top_artists"][0]["artist"], "Artist A");
    assert_eq!(month["top_artists"][0]["plays"], 3);
    assert_eq!(month["top_artists"][1]["artist"], "Artist B");
    assert_eq!(month["top_artists"][1]["plays"], 2);

    let invalid = get(&pool, "/api/v1/discover/trends?period=decade").await;
    assert_eq!(invalid.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn trends_are_empty_without_public_scrobbles(pool: PgPool) {
    let ghost = seed_user(&pool, 1, "ghost").await;
    sqlx::query("UPDATE users SET is_public = false WHERE id = $1")
        .bind(ghost)
        .execute(&pool)
        .await
        .unwrap();
    seed_scrobble(&pool, ghost, "Secret", "Artist Z", "Album Z", None, 10).await;

    let body = body_json(get(&pool, "/api/v1/discover/trends").await).await;

    assert_eq!(body["period"], "week");
    assert_eq!(body["scrobbles"], 0);
    assert_eq!(body["listeners"], 0);
    assert_eq!(body["artists"], 0);
    assert_eq!(body["albums"], 0);
    assert!(body["top_artists"].as_array().unwrap().is_empty());
    assert!(body["top_albums"].as_array().unwrap().is_empty());
    assert!(body["top_tracks"].as_array().unwrap().is_empty());
}
