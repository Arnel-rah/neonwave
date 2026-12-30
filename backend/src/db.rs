use chrono::{DateTime, NaiveDate, Utc};
use serde::Serialize;
use sqlx::{PgExecutor, PgPool, Postgres, Transaction};

use crate::domain::track::{TrackInput, TrackSource};

pub async fn upsert_track<'e, E>(executor: E, track: &TrackInput) -> Result<i64, sqlx::Error>
where
    E: PgExecutor<'e>,
{
    if track.source == TrackSource::Youtube {
        return sqlx::query_scalar(
            "INSERT INTO tracks \
               (track_number, title, artist, subtitle, album, year, duration_s, cover_url, source, external_id) \
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'youtube', $9) \
             ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL \
             DO UPDATE SET \
               cover_url = COALESCE(EXCLUDED.cover_url, tracks.cover_url), \
               title = EXCLUDED.title, \
               artist = EXCLUDED.artist, \
               album = EXCLUDED.album, \
               duration_s = EXCLUDED.duration_s \
             RETURNING id",
        )
        .bind(&track.number)
        .bind(&track.title)
        .bind(&track.artist)
        .bind(&track.subtitle)
        .bind(&track.album)
        .bind(track.year.map(|year| year as i16))
        .bind(track.duration_s)
        .bind(&track.cover_url)
        .bind(&track.external_id)
        .fetch_one(executor)
        .await;
    }

    sqlx::query_scalar(
        "INSERT INTO tracks \
           (track_number, title, artist, subtitle, album, year, duration_s, cover_url, source) \
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'catalog') \
         ON CONFLICT (title, artist, album) WHERE source = 'catalog' \
         DO UPDATE SET \
           cover_url = COALESCE(tracks.cover_url, EXCLUDED.cover_url), \
           track_number = COALESCE(NULLIF(tracks.track_number, ''), EXCLUDED.track_number), \
           subtitle = COALESCE(tracks.subtitle, EXCLUDED.subtitle), \
           year = COALESCE(tracks.year, EXCLUDED.year) \
         RETURNING id",
    )
    .bind(&track.number)
    .bind(&track.title)
    .bind(&track.artist)
    .bind(&track.subtitle)
    .bind(&track.album)
    .bind(track.year.map(|year| year as i16))
    .bind(track.duration_s)
    .bind(&track.cover_url)
    .fetch_one(executor)
    .await
}

pub struct NewScrobble<'a> {
    pub user_id: i64,
    pub track: &'a TrackInput,
    pub played_at: DateTime<Utc>,
    pub listened_s: i32,
    pub source: &'a str,
    pub external_id: Option<&'a str>,
    pub is_private: bool,
}

pub async fn insert_scrobble(
    pool: &PgPool,
    scrobble: NewScrobble<'_>,
) -> Result<(i64, bool), sqlx::Error> {
    let mut tx = pool.begin().await?;
    let result = insert_scrobble_in_tx(&mut tx, scrobble).await?;
    tx.commit().await?;
    Ok(result)
}

pub async fn insert_scrobble_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    scrobble: NewScrobble<'_>,
) -> Result<(i64, bool), sqlx::Error> {
    let NewScrobble {
        user_id,
        track,
        played_at,
        listened_s,
        source,
        external_id,
        is_private,
    } = scrobble;

    if let Some(external_id) = external_id {
        let existing: Option<i64> =
            sqlx::query_scalar("SELECT id FROM scrobbles WHERE user_id = $1 AND external_id = $2")
                .bind(user_id)
                .bind(external_id)
                .fetch_optional(&mut **tx)
                .await?;
        if let Some(id) = existing {
            return Ok((id, false));
        }
    }

    let track_id = upsert_track(&mut **tx, track).await?;
    let inserted: Option<i64> = sqlx::query_scalar(
        "INSERT INTO scrobbles \
           (user_id, track_id, played_at, listened_s, source, external_id, is_private) \
         VALUES ($1, $2, $3, $4, $5, $6, $7) \
         ON CONFLICT DO NOTHING \
         RETURNING id",
    )
    .bind(user_id)
    .bind(track_id)
    .bind(played_at)
    .bind(listened_s)
    .bind(source)
    .bind(external_id)
    .bind(is_private)
    .fetch_optional(&mut **tx)
    .await?;

    let (id, created) = match inserted {
        Some(id) => (id, true),
        None => {
            let existing: i64 = sqlx::query_scalar(
                "SELECT id FROM scrobbles \
                 WHERE user_id = $1 \
                   AND ((track_id = $2 AND played_at = $3) \
                        OR ($4::text IS NOT NULL AND external_id = $4)) \
                 ORDER BY id \
                 LIMIT 1",
            )
            .bind(user_id)
            .bind(track_id)
            .bind(played_at)
            .bind(external_id)
            .fetch_one(&mut **tx)
            .await?;
            (existing, false)
        }
    };

    Ok((id, created))
}

pub async fn set_now_playing(
    pool: &PgPool,
    user_id: i64,
    track_id: i64,
    started_at: DateTime<Utc>,
    duration_s: i32,
    is_private: bool,
    source: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO now_playing \
           (user_id, track_id, started_at, expires_at, is_private, source) \
         VALUES ($1, $2, $3, now() + make_interval(secs => $4), $5, $6) \
         ON CONFLICT (user_id) DO UPDATE SET \
           track_id = EXCLUDED.track_id, \
           started_at = EXCLUDED.started_at, \
           expires_at = EXCLUDED.expires_at, \
           is_private = EXCLUDED.is_private, \
           source = EXCLUDED.source",
    )
    .bind(user_id)
    .bind(track_id)
    .bind(started_at)
    .bind(f64::from(duration_s) + 30.0)
    .bind(is_private)
    .bind(source)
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

pub async fn get_cached_json(
    pool: &PgPool,
    cache_key: &str,
) -> Result<Option<serde_json::Value>, sqlx::Error> {
    let row: Option<(String,)> = sqlx::query_as(
        "SELECT payload FROM jamendo_cache WHERE cache_key = $1 AND expires_at > now()",
    )
    .bind(cache_key)
    .fetch_optional(pool)
    .await?;

    row.map(|(payload,)| serde_json::from_str(&payload))
        .transpose()
        .map_err(|e| sqlx::Error::Decode(Box::new(e)))
}

pub async fn delete_cached_json(pool: &PgPool, cache_key: &str) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM jamendo_cache WHERE cache_key = $1")
        .bind(cache_key)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn set_cached_json(
    pool: &PgPool,
    cache_key: &str,
    payload: &serde_json::Value,
    ttl_seconds: i64,
) -> Result<(), sqlx::Error> {
    let payload_json =
        serde_json::to_string(payload).map_err(|e| sqlx::Error::Decode(Box::new(e)))?;

    sqlx::query(
        "INSERT INTO jamendo_cache (cache_key, payload, expires_at) \
         VALUES ($1, $2, now() + make_interval(secs => $3)) \
         ON CONFLICT (cache_key) \
         DO UPDATE SET payload = EXCLUDED.payload, expires_at = EXCLUDED.expires_at",
    )
    .bind(cache_key)
    .bind(payload_json)
    .bind(ttl_seconds)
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
pub struct ProfileCard {
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub is_public: bool,
}

pub async fn followed_profiles(
    pool: &PgPool,
    follower_id: i64,
) -> Result<Vec<ProfileCard>, sqlx::Error> {
    sqlx::query_as::<_, ProfileCard>(
        "SELECT u.username, u.display_name, u.avatar_url, u.is_public \
         FROM follows f \
         JOIN users u ON u.id = f.followed_id \
         WHERE f.follower_id = $1 \
         ORDER BY f.created_at DESC, u.id \
         LIMIT 100",
    )
    .bind(follower_id)
    .fetch_all(pool)
    .await
}

pub async fn suggested_profiles(
    pool: &PgPool,
    viewer_id: i64,
) -> Result<Vec<ProfileCard>, sqlx::Error> {
    sqlx::query_as::<_, ProfileCard>(
        "SELECT u.username, u.display_name, u.avatar_url, u.is_public \
         FROM users u \
         WHERE u.id <> $1 \
           AND u.is_public \
           AND NOT EXISTS ( \
               SELECT 1 FROM follows f \
               WHERE f.follower_id = $1 AND f.followed_id = u.id \
           ) \
         ORDER BY u.id \
         LIMIT 24",
    )
    .bind(viewer_id)
    .fetch_all(pool)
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
    include_private: bool,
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
           AND ($5 OR NOT s.is_private) \
           AND ($2::timestamptz IS NULL \
                OR (s.played_at, s.id) < ($2::timestamptz, $3::bigint)) \
         ORDER BY s.played_at DESC, s.id DESC \
         LIMIT $4",
    )
    .bind(user_id)
    .bind(before_at)
    .bind(before_id)
    .bind(limit)
    .bind(include_private)
    .fetch_all(pool)
    .await
}

pub async fn stats_totals(
    pool: &PgPool,
    user_id: i64,
    since: Option<DateTime<Utc>>,
    until: Option<DateTime<Utc>>,
    include_private: bool,
) -> Result<(i64, i64), sqlx::Error> {
    sqlx::query_as::<_, (i64, i64)>(
        "SELECT count(*), COALESCE(sum(listened_s), 0)::bigint \
         FROM scrobbles \
         WHERE user_id = $1 \
           AND ($4 OR NOT is_private) \
           AND ($2::timestamptz IS NULL OR played_at >= $2::timestamptz) \
           AND ($3::timestamptz IS NULL OR played_at < $3::timestamptz)",
    )
    .bind(user_id)
    .bind(since)
    .bind(until)
    .bind(include_private)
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
    until: Option<DateTime<Utc>>,
    include_private: bool,
) -> Result<Vec<TopArtist>, sqlx::Error> {
    sqlx::query_as::<_, TopArtist>(
        "SELECT t.artist, count(*) AS plays, \
                (COALESCE(sum(s.listened_s), 0) / 60)::bigint AS minutes \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
           AND ($4 OR NOT s.is_private) \
           AND ($2::timestamptz IS NULL OR s.played_at >= $2::timestamptz) \
           AND ($3::timestamptz IS NULL OR s.played_at < $3::timestamptz) \
         GROUP BY t.artist \
         ORDER BY plays DESC, t.artist ASC \
         LIMIT 10",
    )
    .bind(user_id)
    .bind(since)
    .bind(until)
    .bind(include_private)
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
    until: Option<DateTime<Utc>>,
    include_private: bool,
) -> Result<Vec<TopTrack>, sqlx::Error> {
    sqlx::query_as::<_, TopTrack>(
        "SELECT t.title, t.artist, count(*) AS plays \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
           AND ($4 OR NOT s.is_private) \
           AND ($2::timestamptz IS NULL OR s.played_at >= $2::timestamptz) \
           AND ($3::timestamptz IS NULL OR s.played_at < $3::timestamptz) \
         GROUP BY t.id, t.title, t.artist \
         ORDER BY plays DESC, t.title ASC \
         LIMIT 10",
    )
    .bind(user_id)
    .bind(since)
    .bind(until)
    .bind(include_private)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TopAlbum {
    pub album: String,
    pub artist: String,
    pub plays: i64,
    pub minutes: i64,
}

pub async fn top_albums(
    pool: &PgPool,
    user_id: i64,
    since: Option<DateTime<Utc>>,
    until: Option<DateTime<Utc>>,
    include_private: bool,
) -> Result<Vec<TopAlbum>, sqlx::Error> {
    sqlx::query_as::<_, TopAlbum>(
        "SELECT t.album, t.artist, count(*) AS plays, \
                (COALESCE(sum(s.listened_s), 0) / 60)::bigint AS minutes \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
           AND t.album <> '' \
           AND ($4 OR NOT s.is_private) \
           AND ($2::timestamptz IS NULL OR s.played_at >= $2::timestamptz) \
           AND ($3::timestamptz IS NULL OR s.played_at < $3::timestamptz) \
         GROUP BY t.album, t.artist \
         ORDER BY plays DESC, t.album ASC \
         LIMIT 10",
    )
    .bind(user_id)
    .bind(since)
    .bind(until)
    .bind(include_private)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow, Clone)]
pub struct DailyActivity {
    pub date: NaiveDate,
    pub scrobbles: i64,
    pub minutes: i64,
}

pub async fn daily_activity(
    pool: &PgPool,
    user_id: i64,
    since: DateTime<Utc>,
    until: DateTime<Utc>,
    include_private: bool,
) -> Result<Vec<DailyActivity>, sqlx::Error> {
    sqlx::query_as::<_, DailyActivity>(
        "SELECT (played_at AT TIME ZONE 'UTC')::date AS date, \
                count(*) AS scrobbles, \
                (COALESCE(sum(listened_s), 0) / 60)::bigint AS minutes \
         FROM scrobbles \
         WHERE user_id = $1 \
           AND ($4 OR NOT is_private) \
           AND played_at >= $2 AND played_at < $3 \
         GROUP BY (played_at AT TIME ZONE 'UTC')::date \
         ORDER BY date ASC",
    )
    .bind(user_id)
    .bind(since)
    .bind(until)
    .bind(include_private)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow, Clone)]
pub struct HourCount {
    pub hour: i32,
    pub scrobbles: i64,
}

pub async fn listening_hours(
    pool: &PgPool,
    user_id: i64,
    since: Option<DateTime<Utc>>,
    until: Option<DateTime<Utc>>,
    include_private: bool,
) -> Result<Vec<HourCount>, sqlx::Error> {
    sqlx::query_as::<_, HourCount>(
        "SELECT gs.hour, count(s.id) AS scrobbles \
         FROM generate_series(0, 23) AS gs(hour) \
         LEFT JOIN scrobbles s \
           ON s.user_id = $1 \
          AND ($4 OR NOT s.is_private) \
          AND EXTRACT(HOUR FROM s.played_at AT TIME ZONE 'UTC')::int = gs.hour \
          AND ($2::timestamptz IS NULL OR s.played_at >= $2::timestamptz) \
          AND ($3::timestamptz IS NULL OR s.played_at < $3::timestamptz) \
         GROUP BY gs.hour \
         ORDER BY gs.hour ASC",
    )
    .bind(user_id)
    .bind(since)
    .bind(until)
    .bind(include_private)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TrendTotals {
    pub scrobbles: i64,
    pub listeners: i64,
    pub artists: i64,
    pub albums: i64,
}

pub async fn trend_totals(
    pool: &PgPool,
    since: Option<DateTime<Utc>>,
) -> Result<TrendTotals, sqlx::Error> {
    sqlx::query_as::<_, TrendTotals>(
        "SELECT count(*) AS scrobbles, \
                count(DISTINCT s.user_id) AS listeners, \
                count(DISTINCT t.artist) AS artists, \
                count(DISTINCT NULLIF(t.album, '')) AS albums \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         JOIN users u ON u.id = s.user_id \
         WHERE u.is_public \
           AND NOT s.is_private \
           AND ($1::timestamptz IS NULL OR s.played_at >= $1::timestamptz)",
    )
    .bind(since)
    .fetch_one(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TrendArtist {
    pub artist: String,
    pub plays: i64,
    pub listeners: i64,
    pub minutes: i64,
}

pub async fn trend_artists(
    pool: &PgPool,
    since: Option<DateTime<Utc>>,
    limit: i64,
) -> Result<Vec<TrendArtist>, sqlx::Error> {
    sqlx::query_as::<_, TrendArtist>(
        "SELECT t.artist, count(*) AS plays, \
                count(DISTINCT s.user_id) AS listeners, \
                (COALESCE(sum(s.listened_s), 0) / 60)::bigint AS minutes \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         JOIN users u ON u.id = s.user_id \
         WHERE u.is_public \
           AND NOT s.is_private \
           AND ($1::timestamptz IS NULL OR s.played_at >= $1::timestamptz) \
         GROUP BY t.artist \
         ORDER BY plays DESC, listeners DESC, t.artist ASC \
         LIMIT $2",
    )
    .bind(since)
    .bind(limit)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TrendAlbum {
    pub album: String,
    pub artist: String,
    pub plays: i64,
    pub listeners: i64,
    pub minutes: i64,
    pub cover_url: Option<String>,
}

pub async fn trend_albums(
    pool: &PgPool,
    since: Option<DateTime<Utc>>,
    limit: i64,
) -> Result<Vec<TrendAlbum>, sqlx::Error> {
    sqlx::query_as::<_, TrendAlbum>(
        "SELECT t.album, t.artist, count(*) AS plays, \
                count(DISTINCT s.user_id) AS listeners, \
                (COALESCE(sum(s.listened_s), 0) / 60)::bigint AS minutes, \
                max(t.cover_url) AS cover_url \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         JOIN users u ON u.id = s.user_id \
         WHERE u.is_public \
           AND NOT s.is_private \
           AND t.album <> '' \
           AND ($1::timestamptz IS NULL OR s.played_at >= $1::timestamptz) \
         GROUP BY t.album, t.artist \
         ORDER BY plays DESC, listeners DESC, t.album ASC \
         LIMIT $2",
    )
    .bind(since)
    .bind(limit)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TrendTrack {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub plays: i64,
    pub listeners: i64,
    pub cover_url: Option<String>,
}

pub async fn trend_tracks(
    pool: &PgPool,
    since: Option<DateTime<Utc>>,
    limit: i64,
) -> Result<Vec<TrendTrack>, sqlx::Error> {
    sqlx::query_as::<_, TrendTrack>(
        "SELECT t.title, t.artist, t.album, count(*) AS plays, \
                count(DISTINCT s.user_id) AS listeners, t.cover_url \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         JOIN users u ON u.id = s.user_id \
         WHERE u.is_public \
           AND NOT s.is_private \
           AND ($1::timestamptz IS NULL OR s.played_at >= $1::timestamptz) \
         GROUP BY t.id, t.title, t.artist, t.album, t.cover_url \
         ORDER BY plays DESC, listeners DESC, t.title ASC, t.artist ASC \
         LIMIT $2",
    )
    .bind(since)
    .bind(limit)
    .fetch_all(pool)
    .await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct WrappedTotals {
    pub scrobbles: i64,
    pub minutes: i64,
    pub unique_artists: i64,
    pub unique_tracks: i64,
    pub unique_albums: i64,
    pub active_days: i64,
}

pub async fn wrapped_totals(
    pool: &PgPool,
    user_id: i64,
    since: DateTime<Utc>,
    until: DateTime<Utc>,
    include_private: bool,
) -> Result<WrappedTotals, sqlx::Error> {
    sqlx::query_as::<_, WrappedTotals>(
        "SELECT count(*) AS scrobbles, \
                (COALESCE(sum(s.listened_s), 0) / 60)::bigint AS minutes, \
                count(DISTINCT t.artist) AS unique_artists, \
                count(DISTINCT s.track_id) AS unique_tracks, \
                count(DISTINCT NULLIF(t.album, '')) AS unique_albums, \
                count(DISTINCT (s.played_at AT TIME ZONE 'UTC')::date) AS active_days \
         FROM scrobbles s \
         JOIN tracks t ON t.id = s.track_id \
         WHERE s.user_id = $1 \
           AND ($4 OR NOT s.is_private) \
           AND s.played_at >= $2 AND s.played_at < $3",
    )
    .bind(user_id)
    .bind(since)
    .bind(until)
    .bind(include_private)
    .fetch_one(pool)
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
    include_private: bool,
) -> Result<Option<NowPlayingRow>, sqlx::Error> {
    sqlx::query_as::<_, NowPlayingRow>(
        "SELECT t.title, t.artist, t.album, t.duration_s, t.cover_url, \
                np.started_at, np.expires_at \
         FROM now_playing np \
         JOIN tracks t ON t.id = np.track_id \
         WHERE np.user_id = $1 AND np.expires_at > now() \
           AND ($2 OR NOT np.is_private)",
    )
    .bind(user_id)
    .bind(include_private)
    .fetch_optional(pool)
    .await
}

pub async fn follow(pool: &PgPool, follower_id: i64, followed_id: i64) -> Result<(), sqlx::Error> {
    let mut tx = pool.begin().await?;
    let inserted: Option<i64> = sqlx::query_scalar(
        "INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2) \
         ON CONFLICT DO NOTHING RETURNING follower_id",
    )
    .bind(follower_id)
    .bind(followed_id)
    .fetch_optional(&mut *tx)
    .await?;

    if inserted.is_some() {
        create_notification(&mut *tx, followed_id, follower_id, "follow").await?;
    }

    tx.commit().await?;
    Ok(())
}

pub async fn create_notification<'e, E>(
    executor: E,
    recipient_id: i64,
    actor_id: i64,
    kind: &str,
) -> Result<(), sqlx::Error>
where
    E: PgExecutor<'e>,
{
    sqlx::query("INSERT INTO notifications (recipient_id, actor_id, kind) VALUES ($1, $2, $3)")
        .bind(recipient_id)
        .bind(actor_id)
        .bind(kind)
        .execute(executor)
        .await?;
    Ok(())
}

#[derive(Serialize, sqlx::FromRow)]
pub struct NotificationItem {
    pub id: i64,
    pub kind: String,
    pub created_at: DateTime<Utc>,
    pub read_at: Option<DateTime<Utc>>,
    pub actor_username: String,
    pub actor_display_name: Option<String>,
    pub actor_avatar_url: Option<String>,
}

pub async fn notifications(
    pool: &PgPool,
    recipient_id: i64,
    limit: i64,
) -> Result<Vec<NotificationItem>, sqlx::Error> {
    sqlx::query_as::<_, NotificationItem>(
        "SELECT n.id, n.kind, n.created_at, n.read_at, \
                u.username AS actor_username, \
                u.display_name AS actor_display_name, \
                u.avatar_url AS actor_avatar_url \
         FROM notifications n \
         JOIN users u ON u.id = n.actor_id \
         WHERE n.recipient_id = $1 \
         ORDER BY n.created_at DESC, n.id DESC \
         LIMIT $2",
    )
    .bind(recipient_id)
    .bind(limit)
    .fetch_all(pool)
    .await
}

pub async fn unread_notification_count(
    pool: &PgPool,
    recipient_id: i64,
) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar(
        "SELECT count(*) FROM notifications WHERE recipient_id = $1 AND read_at IS NULL",
    )
    .bind(recipient_id)
    .fetch_one(pool)
    .await
}

pub async fn mark_notification_read(
    pool: &PgPool,
    recipient_id: i64,
    notification_id: i64,
) -> Result<bool, sqlx::Error> {
    let updated: Option<i64> = sqlx::query_scalar(
        "UPDATE notifications \
         SET read_at = COALESCE(read_at, now()) \
         WHERE id = $1 AND recipient_id = $2 \
         RETURNING id",
    )
    .bind(notification_id)
    .bind(recipient_id)
    .fetch_optional(pool)
    .await?;
    Ok(updated.is_some())
}

pub async fn mark_all_notifications_read(
    pool: &PgPool,
    recipient_id: i64,
) -> Result<u64, sqlx::Error> {
    let result = sqlx::query(
        "UPDATE notifications SET read_at = now() \
         WHERE recipient_id = $1 AND read_at IS NULL",
    )
    .bind(recipient_id)
    .execute(pool)
    .await?;
    Ok(result.rows_affected())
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
           AND NOT s.is_private \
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

#[derive(Serialize, sqlx::FromRow, Clone)]
pub struct TrackRow {
    pub id: i64,
    #[serde(rename = "number")]
    pub track_number: String,
    pub title: String,
    pub artist: String,
    pub subtitle: Option<String>,
    pub album: String,
    pub year: Option<i32>,
    pub duration_s: i32,
    pub cover_url: Option<String>,
    pub source: String,
    pub external_id: Option<String>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct FavoriteRow {
    pub track_id: i64,
    #[serde(rename = "number")]
    pub track_number: String,
    pub title: String,
    pub artist: String,
    pub subtitle: Option<String>,
    pub album: String,
    pub year: Option<i32>,
    pub duration_s: i32,
    pub cover_url: Option<String>,
    pub source: String,
    pub external_id: Option<String>,
    pub favorited_at: DateTime<Utc>,
}

pub async fn list_favorites(pool: &PgPool, user_id: i64) -> Result<Vec<FavoriteRow>, sqlx::Error> {
    sqlx::query_as::<_, FavoriteRow>(
        "SELECT f.track_id, t.track_number, t.title, t.artist, t.subtitle, t.album, \
                t.year::int AS year, t.duration_s, t.cover_url, t.source, t.external_id, \
                f.created_at AS favorited_at \
         FROM favorites f \
         JOIN tracks t ON t.id = f.track_id \
         WHERE f.user_id = $1 \
         ORDER BY f.created_at DESC, t.id DESC \
         LIMIT 500",
    )
    .bind(user_id)
    .fetch_all(pool)
    .await
}

pub async fn add_favorite(pool: &PgPool, user_id: i64, track_id: i64) -> Result<bool, sqlx::Error> {
    let inserted: Option<i64> = sqlx::query_scalar(
        "INSERT INTO favorites (user_id, track_id) VALUES ($1, $2) \
         ON CONFLICT DO NOTHING \
         RETURNING track_id",
    )
    .bind(user_id)
    .bind(track_id)
    .fetch_optional(pool)
    .await?;
    Ok(inserted.is_some())
}

pub async fn remove_favorite(
    pool: &PgPool,
    user_id: i64,
    track_id: i64,
) -> Result<u64, sqlx::Error> {
    let result = sqlx::query("DELETE FROM favorites WHERE user_id = $1 AND track_id = $2")
        .bind(user_id)
        .bind(track_id)
        .execute(pool)
        .await?;
    Ok(result.rows_affected())
}

#[derive(sqlx::FromRow)]
pub struct PlaylistRecord {
    pub id: i64,
    pub user_id: i64,
    pub name: String,
    pub description: String,
    pub is_public: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, sqlx::FromRow, Clone)]
pub struct PlaylistSummary {
    pub id: i64,
    pub name: String,
    pub description: String,
    pub is_public: bool,
    pub track_count: i64,
    pub cover_url: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct PublicPlaylist {
    pub id: i64,
    pub name: String,
    pub description: String,
    pub is_public: bool,
    pub track_count: i64,
    pub cover_url: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub owner_username: String,
    pub owner_display_name: Option<String>,
    pub owner_avatar_url: Option<String>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct PlaylistOwner {
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    #[serde(skip_serializing)]
    pub is_public: bool,
}

pub async fn playlist_owner(
    pool: &PgPool,
    user_id: i64,
) -> Result<Option<PlaylistOwner>, sqlx::Error> {
    sqlx::query_as::<_, PlaylistOwner>(
        "SELECT username, display_name, avatar_url, is_public FROM users WHERE id = $1",
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await
}

pub async fn public_playlists(
    pool: &PgPool,
    limit: i64,
) -> Result<Vec<PublicPlaylist>, sqlx::Error> {
    sqlx::query_as::<_, PublicPlaylist>(
        "SELECT p.id, p.name, p.description, p.is_public, p.created_at, p.updated_at, \
                (SELECT count(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id) AS track_count, \
                (SELECT t.cover_url FROM playlist_tracks pt \
                   JOIN tracks t ON t.id = pt.track_id \
                  WHERE pt.playlist_id = p.id AND t.cover_url IS NOT NULL \
                  ORDER BY pt.position ASC LIMIT 1) AS cover_url, \
                u.username AS owner_username, \
                u.display_name AS owner_display_name, \
                u.avatar_url AS owner_avatar_url \
         FROM playlists p \
         JOIN users u ON u.id = p.user_id \
         WHERE p.is_public AND u.is_public \
         ORDER BY p.updated_at DESC, p.id DESC \
         LIMIT $1",
    )
    .bind(limit)
    .fetch_all(pool)
    .await
}

pub async fn playlists_for_user(
    pool: &PgPool,
    user_id: i64,
    only_public: bool,
) -> Result<Vec<PlaylistSummary>, sqlx::Error> {
    sqlx::query_as::<_, PlaylistSummary>(
        "SELECT p.id, p.name, p.description, p.is_public, p.created_at, p.updated_at, \
                (SELECT count(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id) AS track_count, \
                (SELECT t.cover_url FROM playlist_tracks pt \
                   JOIN tracks t ON t.id = pt.track_id \
                  WHERE pt.playlist_id = p.id AND t.cover_url IS NOT NULL \
                  ORDER BY pt.position ASC LIMIT 1) AS cover_url \
         FROM playlists p \
         WHERE p.user_id = $1 AND (NOT $2 OR p.is_public) \
         ORDER BY p.updated_at DESC, p.id DESC",
    )
    .bind(user_id)
    .bind(only_public)
    .fetch_all(pool)
    .await
}

pub async fn playlist_summary(
    pool: &PgPool,
    playlist_id: i64,
) -> Result<Option<PlaylistSummary>, sqlx::Error> {
    sqlx::query_as::<_, PlaylistSummary>(
        "SELECT p.id, p.name, p.description, p.is_public, p.created_at, p.updated_at, \
                (SELECT count(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id) AS track_count, \
                (SELECT t.cover_url FROM playlist_tracks pt \
                   JOIN tracks t ON t.id = pt.track_id \
                  WHERE pt.playlist_id = p.id AND t.cover_url IS NOT NULL \
                  ORDER BY pt.position ASC LIMIT 1) AS cover_url \
         FROM playlists p \
         WHERE p.id = $1",
    )
    .bind(playlist_id)
    .fetch_optional(pool)
    .await
}

pub async fn find_playlist(
    pool: &PgPool,
    playlist_id: i64,
) -> Result<Option<PlaylistRecord>, sqlx::Error> {
    sqlx::query_as::<_, PlaylistRecord>(
        "SELECT id, user_id, name, description, is_public, created_at, updated_at \
         FROM playlists WHERE id = $1",
    )
    .bind(playlist_id)
    .fetch_optional(pool)
    .await
}

pub async fn create_playlist(
    pool: &PgPool,
    user_id: i64,
    name: &str,
    description: &str,
    is_public: bool,
) -> Result<PlaylistSummary, sqlx::Error> {
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO playlists (user_id, name, description, is_public) \
         VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(user_id)
    .bind(name)
    .bind(description)
    .bind(is_public)
    .fetch_one(pool)
    .await?;

    playlist_summary(pool, id)
        .await?
        .ok_or(sqlx::Error::RowNotFound)
}

pub async fn update_playlist(
    pool: &PgPool,
    playlist_id: i64,
    name: Option<&str>,
    description: Option<&str>,
    is_public: Option<bool>,
) -> Result<Option<PlaylistSummary>, sqlx::Error> {
    let updated: Option<i64> = sqlx::query_scalar(
        "UPDATE playlists \
         SET name = COALESCE($2, name), \
             description = COALESCE($3, description), \
             is_public = COALESCE($4, is_public), \
             updated_at = now() \
         WHERE id = $1 RETURNING id",
    )
    .bind(playlist_id)
    .bind(name)
    .bind(description)
    .bind(is_public)
    .fetch_optional(pool)
    .await?;

    match updated {
        Some(id) => playlist_summary(pool, id).await,
        None => Ok(None),
    }
}

pub async fn delete_playlist(pool: &PgPool, playlist_id: i64) -> Result<u64, sqlx::Error> {
    let result = sqlx::query("DELETE FROM playlists WHERE id = $1")
        .bind(playlist_id)
        .execute(pool)
        .await?;
    Ok(result.rows_affected())
}

#[derive(sqlx::FromRow)]
pub struct PlaylistTrackRow {
    pub position: i64,
    pub added_at: DateTime<Utc>,
    pub track_id: i64,
    pub track_number: String,
    pub title: String,
    pub artist: String,
    pub subtitle: Option<String>,
    pub album: String,
    pub year: Option<i32>,
    pub duration_s: i32,
    pub cover_url: Option<String>,
    pub source: String,
    pub external_id: Option<String>,
}

pub async fn playlist_tracks(
    pool: &PgPool,
    playlist_id: i64,
) -> Result<Vec<PlaylistTrackRow>, sqlx::Error> {
    sqlx::query_as::<_, PlaylistTrackRow>(
        "SELECT pt.position, pt.added_at, t.id AS track_id, t.track_number, t.title, \
                t.artist, t.subtitle, t.album, t.year::int AS year, t.duration_s, t.cover_url, \
                t.source, t.external_id \
         FROM playlist_tracks pt \
         JOIN tracks t ON t.id = pt.track_id \
         WHERE pt.playlist_id = $1 \
         ORDER BY pt.position ASC, pt.added_at ASC",
    )
    .bind(playlist_id)
    .fetch_all(pool)
    .await
}

pub async fn playlist_track_ids(pool: &PgPool, playlist_id: i64) -> Result<Vec<i64>, sqlx::Error> {
    sqlx::query_scalar("SELECT track_id FROM playlist_tracks WHERE playlist_id = $1")
        .bind(playlist_id)
        .fetch_all(pool)
        .await
}

pub async fn add_playlist_track(
    pool: &PgPool,
    playlist_id: i64,
    track_id: i64,
) -> Result<Option<i64>, sqlx::Error> {
    let mut tx = pool.begin().await?;
    let position: Option<i64> = sqlx::query_scalar(
        "INSERT INTO playlist_tracks (playlist_id, track_id, position) \
         SELECT $1, $2, COALESCE(MAX(position), 0) + 1 \
         FROM playlist_tracks WHERE playlist_id = $1 \
         ON CONFLICT (playlist_id, track_id) DO NOTHING \
         RETURNING position",
    )
    .bind(playlist_id)
    .bind(track_id)
    .fetch_optional(&mut *tx)
    .await?;

    if position.is_some() {
        sqlx::query("UPDATE playlists SET updated_at = now() WHERE id = $1")
            .bind(playlist_id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(position)
}

pub async fn remove_playlist_track(
    pool: &PgPool,
    playlist_id: i64,
    track_id: i64,
) -> Result<bool, sqlx::Error> {
    let mut tx = pool.begin().await?;
    let result =
        sqlx::query("DELETE FROM playlist_tracks WHERE playlist_id = $1 AND track_id = $2")
            .bind(playlist_id)
            .bind(track_id)
            .execute(&mut *tx)
            .await?;

    if result.rows_affected() > 0 {
        sqlx::query("UPDATE playlists SET updated_at = now() WHERE id = $1")
            .bind(playlist_id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(result.rows_affected() > 0)
}

pub async fn reorder_playlist_tracks(
    pool: &PgPool,
    playlist_id: i64,
    track_ids: &[i64],
) -> Result<(), sqlx::Error> {
    let mut tx = pool.begin().await?;
    for (index, track_id) in track_ids.iter().enumerate() {
        sqlx::query(
            "UPDATE playlist_tracks SET position = $3 \
             WHERE playlist_id = $1 AND track_id = $2",
        )
        .bind(playlist_id)
        .bind(track_id)
        .bind((index + 1) as i64)
        .execute(&mut *tx)
        .await?;
    }
    sqlx::query("UPDATE playlists SET updated_at = now() WHERE id = $1")
        .bind(playlist_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}

#[derive(Serialize, sqlx::FromRow)]
pub struct ListenBrainzTokenRow {
    pub id: i64,
    pub label: String,
    pub token_prefix: String,
    pub created_at: DateTime<Utc>,
    pub last_used_at: Option<DateTime<Utc>>,
}

pub struct ListenBrainzTokenUser {
    pub token_id: i64,
    pub user_id: i64,
    pub username: String,
    pub imports_private: bool,
}

pub async fn list_listenbrainz_tokens(
    pool: &PgPool,
    user_id: i64,
) -> Result<Vec<ListenBrainzTokenRow>, sqlx::Error> {
    sqlx::query_as::<_, ListenBrainzTokenRow>(
        "SELECT id, label, token_prefix, created_at, last_used_at \
         FROM listenbrainz_tokens \
         WHERE user_id = $1 \
         ORDER BY id DESC",
    )
    .bind(user_id)
    .fetch_all(pool)
    .await
}

pub async fn count_listenbrainz_tokens(pool: &PgPool, user_id: i64) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar("SELECT count(*) FROM listenbrainz_tokens WHERE user_id = $1")
        .bind(user_id)
        .fetch_one(pool)
        .await
}

pub async fn create_listenbrainz_token(
    pool: &PgPool,
    user_id: i64,
    label: &str,
    token_prefix: &str,
    token_hash: &[u8],
) -> Result<ListenBrainzTokenRow, sqlx::Error> {
    sqlx::query_as::<_, ListenBrainzTokenRow>(
        "INSERT INTO listenbrainz_tokens (user_id, label, token_prefix, token_hash) \
         VALUES ($1, $2, $3, $4) \
         RETURNING id, label, token_prefix, created_at, last_used_at",
    )
    .bind(user_id)
    .bind(label)
    .bind(token_prefix)
    .bind(token_hash)
    .fetch_one(pool)
    .await
}

pub async fn delete_listenbrainz_token(
    pool: &PgPool,
    user_id: i64,
    token_id: i64,
) -> Result<bool, sqlx::Error> {
    let result = sqlx::query("DELETE FROM listenbrainz_tokens WHERE id = $1 AND user_id = $2")
        .bind(token_id)
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(result.rows_affected() > 0)
}

pub async fn listenbrainz_token_user(
    pool: &PgPool,
    token_hash: &[u8],
) -> Result<Option<ListenBrainzTokenUser>, sqlx::Error> {
    let row: Option<(i64, i64, String, bool)> = sqlx::query_as(
        "SELECT t.id, u.id, u.username, u.imports_private \
         FROM listenbrainz_tokens t \
         JOIN users u ON u.id = t.user_id \
         WHERE t.token_hash = $1",
    )
    .bind(token_hash)
    .fetch_optional(pool)
    .await?;
    Ok(row.map(
        |(token_id, user_id, username, imports_private)| ListenBrainzTokenUser {
            token_id,
            user_id,
            username,
            imports_private,
        },
    ))
}

pub async fn touch_listenbrainz_token(pool: &PgPool, token_id: i64) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE listenbrainz_tokens SET last_used_at = now() WHERE id = $1")
        .bind(token_id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn user_imports_private(
    pool: &PgPool,
    user_id: i64,
) -> Result<Option<bool>, sqlx::Error> {
    sqlx::query_scalar("SELECT imports_private FROM users WHERE id = $1")
        .bind(user_id)
        .fetch_optional(pool)
        .await
}

#[derive(Serialize, sqlx::FromRow, Clone)]
pub struct LastFmConnectionRow {
    pub lastfm_username: String,
    pub newest_played_at: Option<DateTime<Utc>>,
    pub oldest_played_at: Option<DateTime<Utc>>,
    pub last_synced_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

pub async fn lastfm_connection(
    pool: &PgPool,
    user_id: i64,
) -> Result<Option<LastFmConnectionRow>, sqlx::Error> {
    sqlx::query_as::<_, LastFmConnectionRow>(
        "SELECT lastfm_username, newest_played_at, oldest_played_at, last_synced_at, \
                created_at, updated_at \
         FROM lastfm_connections \
         WHERE user_id = $1",
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await
}

pub async fn connect_lastfm(
    pool: &PgPool,
    user_id: i64,
    username: &str,
) -> Result<LastFmConnectionRow, sqlx::Error> {
    sqlx::query_as::<_, LastFmConnectionRow>(
        "INSERT INTO lastfm_connections (user_id, lastfm_username) \
         VALUES ($1, $2) \
         ON CONFLICT (user_id) DO UPDATE SET \
           newest_played_at = CASE \
             WHEN lastfm_connections.lastfm_username = EXCLUDED.lastfm_username \
             THEN lastfm_connections.newest_played_at \
             ELSE NULL \
           END, \
           oldest_played_at = CASE \
             WHEN lastfm_connections.lastfm_username = EXCLUDED.lastfm_username \
             THEN lastfm_connections.oldest_played_at \
             ELSE NULL \
           END, \
           last_synced_at = CASE \
             WHEN lastfm_connections.lastfm_username = EXCLUDED.lastfm_username \
             THEN lastfm_connections.last_synced_at \
             ELSE NULL \
           END, \
           lastfm_username = EXCLUDED.lastfm_username, \
           updated_at = now() \
         RETURNING lastfm_username, newest_played_at, oldest_played_at, last_synced_at, \
                   created_at, updated_at",
    )
    .bind(user_id)
    .bind(username)
    .fetch_one(pool)
    .await
}

pub async fn record_lastfm_import(
    pool: &PgPool,
    user_id: i64,
    newest_played_at: Option<DateTime<Utc>>,
    oldest_played_at: Option<DateTime<Utc>>,
) -> Result<Option<LastFmConnectionRow>, sqlx::Error> {
    sqlx::query_as::<_, LastFmConnectionRow>(
        "UPDATE lastfm_connections \
         SET newest_played_at = CASE \
               WHEN $2::timestamptz IS NULL THEN newest_played_at \
               ELSE GREATEST(COALESCE(newest_played_at, $2), $2) \
             END, \
             oldest_played_at = CASE \
               WHEN $3::timestamptz IS NULL THEN oldest_played_at \
               ELSE LEAST(COALESCE(oldest_played_at, $3), $3) \
             END, \
             last_synced_at = now(), \
             updated_at = now() \
         WHERE user_id = $1 \
         RETURNING lastfm_username, newest_played_at, oldest_played_at, last_synced_at, \
                   created_at, updated_at",
    )
    .bind(user_id)
    .bind(newest_played_at)
    .bind(oldest_played_at)
    .fetch_optional(pool)
    .await
}

pub async fn disconnect_lastfm(pool: &PgPool, user_id: i64) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM lastfm_connections WHERE user_id = $1")
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn lastfm_imported_count(pool: &PgPool, user_id: i64) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar("SELECT count(*) FROM scrobbles WHERE user_id = $1 AND source = 'lastfm'")
        .bind(user_id)
        .fetch_one(pool)
        .await
}

pub struct KnownTrack {
    pub duration_s: i32,
    pub cover_url: Option<String>,
}

pub async fn find_known_track(
    pool: &PgPool,
    artist: &str,
    title: &str,
) -> Result<Option<KnownTrack>, sqlx::Error> {
    let row: Option<(i32, Option<String>)> = sqlx::query_as(
        "SELECT duration_s, cover_url \
         FROM tracks \
         WHERE lower(artist) = lower($1) AND lower(title) = lower($2) \
           AND source = 'catalog' \
           AND duration_s > 30 \
         ORDER BY id \
         LIMIT 1",
    )
    .bind(artist)
    .bind(title)
    .fetch_optional(pool)
    .await?;
    Ok(row.map(|(duration_s, cover_url)| KnownTrack {
        duration_s,
        cover_url,
    }))
}
