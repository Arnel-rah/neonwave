use chrono::{DateTime, Utc};
use serde::Serialize;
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

#[derive(Serialize, sqlx::FromRow)]
pub struct Profile {
    #[serde(skip_serializing)]
    pub id: i64,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub is_public: bool,
}

pub async fn find_profile(pool: &PgPool, username: &str) -> Result<Option<Profile>, sqlx::Error> {
    sqlx::query_as::<_, Profile>(
        "SELECT id, username, display_name, avatar_url, is_public FROM users WHERE username = $1",
    )
    .bind(username)
    .fetch_optional(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct RecentItem {
    pub id: i64,
    pub played_at: DateTime<Utc>,
    pub listened_s: i32,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_s: i32,
    pub cover_url: Option<String>,
}

pub async fn recent_scrobbles(
    pool: &PgPool,
    user_id: i64,
    before: Option<(DateTime<Utc>, i64)>,
    limit: i64,
) -> Result<Vec<RecentItem>, sqlx::Error> {
    let (before_at, before_id) = match before {
        Some((at, id)) => (Some(at), Some(id)),
        None => (None, None),
    };

    sqlx::query_as::<_, RecentItem>(
        "SELECT s.id, s.played_at, s.listened_s, t.title, t.artist, t.album, \
                t.duration_s, t.cover_url \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
           AND ($2::timestamptz IS NULL \
                OR (s.played_at, s.id) < ($2::timestamptz, $3::bigint)) \
         ORDER BY s.played_at DESC, s.id DESC \
         LIMIT $4",
    )
    .bind(user_id)
    .bind(before_at)
    .bind(before_id)
    .bind(limit)
    .fetch_all(pool)
    .await
}

pub async fn stats_totals(
    pool: &PgPool,
    user_id: i64,
    since: Option<DateTime<Utc>>,
) -> Result<(i64, i64), sqlx::Error> {
    sqlx::query_as::<_, (i64, i64)>(
        "SELECT count(*), COALESCE(sum(listened_s), 0)::bigint \
         FROM scrobbles \
         WHERE user_id = $1 AND ($2::timestamptz IS NULL OR played_at >= $2::timestamptz)",
    )
    .bind(user_id)
    .bind(since)
    .fetch_one(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TopArtist {
    pub artist: String,
    pub plays: i64,
    pub minutes: i64,
}

pub async fn top_artists(
    pool: &PgPool,
    user_id: i64,
    since: Option<DateTime<Utc>>,
) -> Result<Vec<TopArtist>, sqlx::Error> {
    sqlx::query_as::<_, TopArtist>(
        "SELECT t.artist, count(*) AS plays, \
                (COALESCE(sum(s.listened_s), 0) / 60)::bigint AS minutes \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
           AND ($2::timestamptz IS NULL OR s.played_at >= $2::timestamptz) \
         GROUP BY t.artist \
         ORDER BY plays DESC, t.artist ASC \
         LIMIT 10",
    )
    .bind(user_id)
    .bind(since)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TopTrack {
    pub title: String,
    pub artist: String,
    pub plays: i64,
}

pub async fn top_tracks(
    pool: &PgPool,
    user_id: i64,
    since: Option<DateTime<Utc>>,
) -> Result<Vec<TopTrack>, sqlx::Error> {
    sqlx::query_as::<_, TopTrack>(
        "SELECT t.title, t.artist, count(*) AS plays \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
           AND ($2::timestamptz IS NULL OR s.played_at >= $2::timestamptz) \
         GROUP BY t.id, t.title, t.artist \
         ORDER BY plays DESC, t.title ASC \
         LIMIT 10",
    )
    .bind(user_id)
    .bind(since)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct NowPlayingRow {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_s: i32,
    pub cover_url: Option<String>,
    pub started_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

pub async fn now_playing(
    pool: &PgPool,
    user_id: i64,
) -> Result<Option<NowPlayingRow>, sqlx::Error> {
    sqlx::query_as::<_, NowPlayingRow>(
        "SELECT t.title, t.artist, t.album, t.duration_s, t.cover_url, \
                np.started_at, np.expires_at \
         FROM now_playing np \
         JOIN tracks t ON t.id = np.track_id \
         WHERE np.user_id = $1 AND np.expires_at > now()",
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await
}

pub async fn follow(pool: &PgPool, follower_id: i64, followed_id: i64) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    )
    .bind(follower_id)
    .bind(followed_id)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn unfollow_by_username(
    pool: &PgPool,
    follower_id: i64,
    username: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "DELETE FROM follows \
         WHERE follower_id = $1 AND followed_id IN (SELECT id FROM users WHERE username = $2)",
    )
    .bind(follower_id)
    .bind(username)
    .execute(pool)
    .await?;
    Ok(())
}

pub struct FollowInfo {
    pub followers: i64,
    pub following: i64,
    pub is_following: bool,
}

pub async fn follow_info(
    pool: &PgPool,
    user_id: i64,
    viewer: Option<i64>,
) -> Result<FollowInfo, sqlx::Error> {
    let (followers, following, is_following): (i64, i64, bool) = sqlx::query_as(
        "SELECT \
           (SELECT count(*) FROM follows WHERE followed_id = $1), \
           (SELECT count(*) FROM follows WHERE follower_id = $1), \
           EXISTS (SELECT 1 FROM follows WHERE follower_id = $2 AND followed_id = $1)",
    )
    .bind(user_id)
    .bind(viewer)
    .fetch_one(pool)
    .await?;

    Ok(FollowInfo {
        followers,
        following,
        is_following,
    })
}

#[derive(Serialize, sqlx::FromRow)]
pub struct FeedItem {
    pub id: i64,
    pub played_at: DateTime<Utc>,
    pub listened_s: i32,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_s: i32,
    pub cover_url: Option<String>,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
}

pub async fn feed(
    pool: &PgPool,
    user_id: i64,
    before: Option<(DateTime<Utc>, i64)>,
    limit: i64,
) -> Result<Vec<FeedItem>, sqlx::Error> {
    let (before_at, before_id) = match before {
        Some((at, id)) => (Some(at), Some(id)),
        None => (None, None),
    };

    sqlx::query_as::<_, FeedItem>(
        "SELECT s.id, s.played_at, s.listened_s, t.title, t.artist, t.album, \
                t.duration_s, t.cover_url, u.username, u.display_name, u.avatar_url \
         FROM scrobbles s \
         JOIN follows f ON f.followed_id = s.user_id AND f.follower_id = $1 \
         JOIN users u ON u.id = s.user_id \
         JOIN tracks t ON t.id = s.track_id \
         WHERE u.is_public \
           AND ($2::timestamptz IS NULL \
                OR (s.played_at, s.id) < ($2::timestamptz, $3::bigint)) \
         ORDER BY s.played_at DESC, s.id DESC \
         LIMIT $4",
    )
    .bind(user_id)
    .bind(before_at)
    .bind(before_id)
    .bind(limit)
    .fetch_all(pool)
    .await
}
