use chrono::{DateTime, Utc};
use sqlx::PgPool;

use crate::domain::track::TrackInput;

pub async fn upsert_track(pool: &PgPool, track: &TrackInput) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar(
        "INSERT INTO tracks (title, artist, album, duration_s, cover_url) \
         VALUES ($1, $2, $3, $4, $5) \
         ON CONFLICT (title, artist, album) \
         DO UPDATE SET cover_url = COALESCE(tracks.cover_url, EXCLUDED.cover_url) \
         RETURNING id",
    )
    .bind(&track.title)
    .bind(&track.artist)
    .bind(&track.album)
    .bind(track.duration_s)
    .bind(&track.cover_url)
    .fetch_one(pool)
    .await
}

pub async fn insert_scrobble(
    pool: &PgPool,
    user_id: i64,
    track_id: i64,
    played_at: DateTime<Utc>,
    listened_s: i32,
) -> Result<(i64, bool), sqlx::Error> {
    let inserted: Option<i64> = sqlx::query_scalar(
        "INSERT INTO scrobbles (user_id, track_id, played_at, listened_s) \
         VALUES ($1, $2, $3, $4) \
         ON CONFLICT (user_id, track_id, played_at) DO NOTHING \
         RETURNING id",
    )
    .bind(user_id)
    .bind(track_id)
    .bind(played_at)
    .bind(listened_s)
    .fetch_optional(pool)
    .await?;

    if let Some(id) = inserted {
        return Ok((id, true));
    }

    let existing: i64 = sqlx::query_scalar(
        "SELECT id FROM scrobbles WHERE user_id = $1 AND track_id = $2 AND played_at = $3",
    )
    .bind(user_id)
    .bind(track_id)
    .bind(played_at)
    .fetch_one(pool)
    .await?;
    Ok((existing, false))
}

pub async fn set_now_playing(
    pool: &PgPool,
    user_id: i64,
    track_id: i64,
    started_at: DateTime<Utc>,
    duration_s: i32,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO now_playing (user_id, track_id, started_at, expires_at) \
         VALUES ($1, $2, $3, now() + make_interval(secs => $4)) \
         ON CONFLICT (user_id) DO UPDATE SET \
           track_id = EXCLUDED.track_id, \
           started_at = EXCLUDED.started_at, \
           expires_at = EXCLUDED.expires_at",
    )
    .bind(user_id)
    .bind(track_id)
    .bind(started_at)
    .bind(f64::from(duration_s) + 30.0)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn clear_now_playing(pool: &PgPool, user_id: i64) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM now_playing WHERE user_id = $1")
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}
