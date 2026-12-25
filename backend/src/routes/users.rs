use std::{convert::Infallible, time::Duration};

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
    response::{
        IntoResponse, Response,
        sse::{Event, KeepAlive, Sse},
    },
};
use chrono::{DateTime, Datelike, Duration as ChronoDuration, NaiveDate, Utc};
use futures_util::stream::{self, Stream};
use serde::{Deserialize, Serialize};

use crate::{
    auth::OptionalAuthUser,
    db::{self, DailyActivity, HourCount, Profile, RecentItem, TopAlbum, TopArtist, TopTrack},
    domain::{cursor, period::Period},
    error::AppError,
    state::AppState,
};

use super::playlists::PlaylistList;

const DEFAULT_LIMIT: i64 = 20;
const MAX_LIMIT: i64 = 100;
const ACTIVITY_DAYS: i64 = 365;
const STREAM_POLL_INTERVAL: Duration = Duration::from_secs(3);

fn utc_midnight(date: NaiveDate) -> DateTime<Utc> {
    date.and_hms_opt(0, 0, 0)
        .expect("midnight is always a valid time")
        .and_utc()
}

fn year_bounds(year: i32) -> Result<(DateTime<Utc>, DateTime<Utc>), AppError> {
    let start = NaiveDate::from_ymd_opt(year, 1, 1)
        .ok_or_else(|| AppError::Validation("year must be between 1970 and 2100".to_owned()))?;
    let end = NaiveDate::from_ymd_opt(year + 1, 1, 1)
        .ok_or_else(|| AppError::Validation("year must be between 1970 and 2100".to_owned()))?;
    Ok((utc_midnight(start), utc_midnight(end)))
}

async fn visible_profile(
    state: &AppState,
    pseudo: &str,
    viewer: Option<i64>,
) -> Result<Profile, AppError> {
    let profile = db::find_profile(&state.pool, &pseudo.to_lowercase())
        .await?
        .ok_or(AppError::NotFound("user"))?;

    if !profile.is_public && viewer != Some(profile.id) {
        return Err(AppError::Forbidden);
    }
    Ok(profile)
}

#[derive(Serialize)]
pub struct ProfileResponse {
    #[serde(flatten)]
    profile: Profile,
    followers: i64,
    following: i64,
    is_following: bool,
    is_me: bool,
}

pub async fn profile(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
) -> Result<Json<ProfileResponse>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let info = db::follow_info(&state.pool, profile.id, viewer).await?;
    let is_me = viewer == Some(profile.id);

    Ok(Json(ProfileResponse {
        followers: info.followers,
        following: info.following,
        is_following: info.is_following,
        is_me,
        profile,
    }))
}

#[derive(Deserialize)]
pub struct RecentQuery {
    limit: Option<i64>,
    before: Option<String>,
}

#[derive(Serialize)]
pub struct RecentPage {
    items: Vec<RecentItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    next_cursor: Option<String>,
}

pub async fn recent(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
    Query(query): Query<RecentQuery>,
) -> Result<Json<RecentPage>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let limit = query.limit.unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT);

    let before = match query.before.as_deref() {
        Some(raw) => Some(
            cursor::decode(raw).ok_or_else(|| AppError::Validation("invalid cursor".to_owned()))?,
        ),
        None => None,
    };

    let include_private = viewer == Some(profile.id);
    let mut items =
        db::recent_scrobbles(&state.pool, profile.id, before, limit + 1, include_private).await?;
    let next_cursor = if items.len() as i64 > limit {
        items.truncate(limit as usize);
        items
            .last()
            .map(|item| cursor::encode(item.played_at, item.id))
    } else {
        None
    };

    Ok(Json(RecentPage { items, next_cursor }))
}

#[derive(Deserialize)]
pub struct StatsQuery {
    period: Option<String>,
}

#[derive(Serialize)]
pub struct StatsResponse {
    period: &'static str,
    scrobbles: i64,
    minutes: i64,
    top_artists: Vec<TopArtist>,
    top_tracks: Vec<TopTrack>,
    top_albums: Vec<TopAlbum>,
    hours: Vec<HourCount>,
}

pub async fn stats(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
    Query(query): Query<StatsQuery>,
) -> Result<Json<StatsResponse>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;

    let period = Period::parse(query.period.as_deref().unwrap_or("week")).ok_or_else(|| {
        AppError::Validation("period must be week, month, year or all".to_owned())
    })?;
    let since = period.since(Utc::now());
    let include_private = viewer == Some(profile.id);

    let (totals, top_artists, top_tracks, top_albums, hours) = tokio::try_join!(
        db::stats_totals(&state.pool, profile.id, since, None, include_private),
        db::top_artists(&state.pool, profile.id, since, None, include_private),
        db::top_tracks(&state.pool, profile.id, since, None, include_private),
        db::top_albums(&state.pool, profile.id, since, None, include_private),
        db::listening_hours(&state.pool, profile.id, since, None, include_private),
    )?;

    Ok(Json(StatsResponse {
        period: period.as_str(),
        scrobbles: totals.0,
        minutes: totals.1 / 60,
        top_artists,
        top_tracks,
        top_albums,
        hours,
    }))
}

#[derive(Serialize)]
pub struct ActivityResponse {
    days: Vec<DailyActivity>,
}

pub async fn activity(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
) -> Result<Json<ActivityResponse>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let today = Utc::now().date_naive();
    let since = utc_midnight(today - ChronoDuration::days(ACTIVITY_DAYS - 1));
    let until = utc_midnight(today + ChronoDuration::days(1));

    let include_private = viewer == Some(profile.id);
    let days = db::daily_activity(&state.pool, profile.id, since, until, include_private).await?;
    Ok(Json(ActivityResponse { days }))
}

#[derive(Deserialize)]
pub struct WrappedQuery {
    year: Option<i32>,
}

#[derive(Serialize)]
pub struct WrappedResponse {
    year: i32,
    scrobbles: i64,
    minutes: i64,
    unique_artists: i64,
    unique_tracks: i64,
    unique_albums: i64,
    active_days: i64,
    top_artists: Vec<TopArtist>,
    top_tracks: Vec<TopTrack>,
    top_albums: Vec<TopAlbum>,
    busiest_day: Option<DailyActivity>,
    top_hour: Option<HourCount>,
}

pub async fn wrapped(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
    Query(query): Query<WrappedQuery>,
) -> Result<Json<WrappedResponse>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let year = query.year.unwrap_or_else(|| Utc::now().year());
    if !(1970..=2100).contains(&year) {
        return Err(AppError::Validation(
            "year must be between 1970 and 2100".to_owned(),
        ));
    }
    let (start, end) = year_bounds(year)?;
    let since = Some(start);
    let until = Some(end);
    let include_private = viewer == Some(profile.id);

    let (totals, mut top_artists, mut top_tracks, mut top_albums, daily, hours) = tokio::try_join!(
        db::wrapped_totals(&state.pool, profile.id, start, end, include_private),
        db::top_artists(&state.pool, profile.id, since, until, include_private),
        db::top_tracks(&state.pool, profile.id, since, until, include_private),
        db::top_albums(&state.pool, profile.id, since, until, include_private),
        db::daily_activity(&state.pool, profile.id, start, end, include_private),
        db::listening_hours(&state.pool, profile.id, since, until, include_private),
    )?;
    top_artists.truncate(5);
    top_tracks.truncate(5);
    top_albums.truncate(5);

    let busiest_day = daily.into_iter().max_by(|a, b| {
        a.scrobbles
            .cmp(&b.scrobbles)
            .then_with(|| b.date.cmp(&a.date))
    });
    let top_hour = hours
        .into_iter()
        .filter(|entry| entry.scrobbles > 0)
        .max_by(|a, b| {
            a.scrobbles
                .cmp(&b.scrobbles)
                .then_with(|| b.hour.cmp(&a.hour))
        });

    Ok(Json(WrappedResponse {
        year,
        scrobbles: totals.scrobbles,
        minutes: totals.minutes,
        unique_artists: totals.unique_artists,
        unique_tracks: totals.unique_tracks,
        unique_albums: totals.unique_albums,
        active_days: totals.active_days,
        top_artists,
        top_tracks,
        top_albums,
        busiest_day,
        top_hour,
    }))
}

pub async fn now_playing(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
) -> Result<Response, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let include_private = viewer == Some(profile.id);

    Ok(
        match db::now_playing(&state.pool, profile.id, include_private).await? {
            Some(row) => Json(row).into_response(),
            None => StatusCode::NO_CONTENT.into_response(),
        },
    )
}

pub async fn now_playing_stream(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
) -> Result<Sse<impl Stream<Item = Result<Event, Infallible>>>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let user_id = profile.id;
    let include_private = viewer == Some(profile.id);
    let pool = state.pool.clone();

    let events = stream::unfold((pool, None::<String>), move |(pool, mut last)| async move {
        loop {
            if let Ok(row) = db::now_playing(&pool, user_id, include_private).await {
                let payload = serde_json::to_string(&row).unwrap_or_else(|_| "null".to_owned());
                if last.as_deref() != Some(payload.as_str()) {
                    last = Some(payload.clone());
                    let event = Event::default().event("nowplaying").data(payload);
                    return Some((Ok::<Event, Infallible>(event), (pool, last)));
                }
            }
            tokio::time::sleep(STREAM_POLL_INTERVAL).await;
        }
    });

    Ok(Sse::new(events).keep_alive(KeepAlive::default()))
}

pub async fn playlists(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(pseudo): Path<String>,
) -> Result<Json<PlaylistList>, AppError> {
    let profile = visible_profile(&state, &pseudo, viewer).await?;
    let items = db::playlists_for_user(&state.pool, profile.id, true).await?;
    Ok(Json(PlaylistList { items }))
}
