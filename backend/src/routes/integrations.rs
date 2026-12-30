use std::collections::{HashMap, HashSet};

use axum::{
    Json,
    body::Bytes,
    extract::{Path, State},
    http::StatusCode,
};
use chrono::{DateTime, Duration, Utc};
use futures_util::stream::{self, StreamExt};
use serde::{Deserialize, Serialize};

use crate::{
    auth::AuthUser,
    db::{self, LastFmConnectionRow, ListenBrainzTokenRow},
    domain::{interop, scrobble, track::TrackInput},
    error::AppError,
    extract::ApiJson,
    lastfm::{self, LastFmError, LastFmTrack},
    spotify::{self, SpotifyImportError},
    state::AppState,
};

const MAX_LISTENBRAINZ_TOKENS: i64 = 10;
const MAX_TOKEN_LABEL_CHARS: usize = 60;
const LASTFM_IMPORT_LIMIT: i64 = 50;
const LASTFM_MAX_IMPORT_LIMIT: i64 = 200;
const LASTFM_SYNC_PAGE_LIMIT: u16 = 200;
const LASTFM_MAX_SYNC_PAGES: u32 = 10;
const LASTFM_MAX_SYNC_TRACKS: usize = 2000;
const LASTFM_CONCURRENCY: usize = 3;
const SPOTIFY_IMPORT_BATCH_SIZE: usize = 250;

#[derive(Serialize)]
pub struct ListenBrainzTokenList {
    items: Vec<ListenBrainzTokenRow>,
}

#[derive(Deserialize)]
pub struct CreateListenBrainzTokenBody {
    #[serde(default)]
    label: Option<String>,
}

#[derive(Serialize)]
pub struct CreatedListenBrainzToken {
    #[serde(flatten)]
    record: ListenBrainzTokenRow,
    token: String,
}

pub async fn list_listenbrainz_tokens(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<ListenBrainzTokenList>, AppError> {
    let items = db::list_listenbrainz_tokens(&state.pool, user.id).await?;
    Ok(Json(ListenBrainzTokenList { items }))
}

pub async fn create_listenbrainz_token(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<CreateListenBrainzTokenBody>,
) -> Result<(StatusCode, Json<CreatedListenBrainzToken>), AppError> {
    let label = body
        .label
        .as_deref()
        .map(str::trim)
        .filter(|label| !label.is_empty())
        .unwrap_or("ListenBrainz")
        .to_owned();
    if label.chars().count() > MAX_TOKEN_LABEL_CHARS {
        return Err(AppError::Validation(format!(
            "label must be at most {MAX_TOKEN_LABEL_CHARS} characters"
        )));
    }
    if db::count_listenbrainz_tokens(&state.pool, user.id).await? >= MAX_LISTENBRAINZ_TOKENS {
        return Err(AppError::Validation(format!(
            "at most {MAX_LISTENBRAINZ_TOKENS} ListenBrainz tokens are allowed"
        )));
    }
    let token = interop::generate_listenbrainz_token();
    let prefix = interop::token_display_prefix(&token);
    let hash = interop::hash_token(&token);
    let record =
        db::create_listenbrainz_token(&state.pool, user.id, &label, &prefix, &hash).await?;
    Ok((
        StatusCode::CREATED,
        Json(CreatedListenBrainzToken { record, token }),
    ))
}

pub async fn delete_listenbrainz_token(
    State(state): State<AppState>,
    user: AuthUser,
    Path(token_id): Path<i64>,
) -> Result<StatusCode, AppError> {
    if !db::delete_listenbrainz_token(&state.pool, user.id, token_id).await? {
        return Err(AppError::NotFound("ListenBrainz token"));
    }
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Serialize)]
pub struct LastFmStatus {
    configured: bool,
    connection: Option<LastFmConnectionRow>,
    imported_scrobbles: i64,
}

#[derive(Deserialize)]
pub struct ConnectLastFmBody {
    username: String,
}

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct LastFmImportBody {
    username: Option<String>,
    before: Option<DateTime<Utc>>,
    limit: Option<i64>,
}

#[derive(Serialize)]
pub struct LastFmImportSummary {
    fetched: usize,
    imported: usize,
    duplicates: usize,
    skipped: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    next_before: Option<DateTime<Utc>>,
}

#[derive(Serialize)]
pub struct SpotifyImportSummary {
    fetched: usize,
    imported: usize,
    duplicates: usize,
    skipped: usize,
}

pub async fn import_spotify(
    State(state): State<AppState>,
    user: AuthUser,
    body: Bytes,
) -> Result<Json<SpotifyImportSummary>, AppError> {
    let imports_private = user_imports_private(&state, user.id).await?;
    let parsed = spotify::parse_history(&body, Utc::now()).map_err(map_spotify_import_error)?;
    let mut summary = SpotifyImportSummary {
        fetched: parsed.fetched,
        imported: 0,
        duplicates: 0,
        skipped: parsed.skipped,
    };

    let mut seen = HashSet::with_capacity(parsed.listens.len());
    let mut prepared = Vec::with_capacity(parsed.listens.len());
    for listen in parsed.listens {
        let duration_s = listen.listened_s.max(scrobble::MIN_TRACK_DURATION_S + 1);
        let track = match (TrackInput {
            number: String::new(),
            title: listen.title.clone(),
            artist: listen.artist.clone(),
            subtitle: None,
            album: listen.album.clone(),
            year: None,
            duration_s,
            cover_url: None,
            source: crate::domain::track::TrackSource::Catalog,
            external_id: None,
        })
        .normalized()
        {
            Ok(track) => track,
            Err(_) => {
                summary.skipped += 1;
                continue;
            }
        };
        if !seen.insert(listen.external_id.clone()) {
            summary.duplicates += 1;
            continue;
        }
        prepared.push((listen, track));
    }

    for batch in prepared.chunks(SPOTIFY_IMPORT_BATCH_SIZE) {
        let mut tx = state.pool.begin().await?;
        for (listen, track) in batch {
            let (_, created) = db::insert_scrobble_in_tx(
                &mut tx,
                db::NewScrobble {
                    user_id: user.id,
                    track,
                    played_at: listen.played_at,
                    listened_s: listen.listened_s,
                    source: "spotify",
                    external_id: Some(listen.external_id.as_str()),
                    is_private: imports_private,
                },
            )
            .await?;
            if created {
                summary.imported += 1;
            } else {
                summary.duplicates += 1;
            }
        }
        tx.commit().await?;
    }

    Ok(Json(summary))
}

pub async fn lastfm_status(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<LastFmStatus>, AppError> {
    Ok(Json(build_lastfm_status(&state, user.id).await?))
}

pub async fn connect_lastfm(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<ConnectLastFmBody>,
) -> Result<Json<LastFmStatus>, AppError> {
    let username = validate_lastfm_username(&body.username)?;
    db::connect_lastfm(&state.pool, user.id, &username).await?;
    Ok(Json(build_lastfm_status(&state, user.id).await?))
}

pub async fn disconnect_lastfm(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<StatusCode, AppError> {
    db::disconnect_lastfm(&state.pool, user.id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn import_lastfm(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<LastFmImportBody>,
) -> Result<Json<LastFmImportSummary>, AppError> {
    let limit = body.limit.unwrap_or(LASTFM_IMPORT_LIMIT);
    if !(1..=LASTFM_MAX_IMPORT_LIMIT).contains(&limit) {
        return Err(AppError::Validation(format!(
            "limit must be between 1 and {LASTFM_MAX_IMPORT_LIMIT}"
        )));
    }
    let username = match body.username.as_deref() {
        Some(raw) => {
            let username = validate_lastfm_username(raw)?;
            db::connect_lastfm(&state.pool, user.id, &username).await?;
            username
        }
        None => {
            db::lastfm_connection(&state.pool, user.id)
                .await?
                .ok_or_else(|| AppError::Validation("connect Last.fm first".to_owned()))?
                .lastfm_username
        }
    };
    let api_key = lastfm_api_key(&state)?;
    let imports_private = user_imports_private(&state, user.id).await?;

    let page = lastfm::recent_tracks(
        &state.http,
        &state.config.lastfm_api_url,
        api_key,
        lastfm::RecentTracksQuery {
            username: &username,
            limit: limit as u16,
            page: Some(1),
            from: None,
            to: body.before.map(|value| value.timestamp()),
        },
    )
    .await
    .map_err(map_lastfm_error)?;

    let outcome =
        import_lastfm_tracks(&state, user.id, &page.tracks, api_key, imports_private).await?;
    let next_before = if page.tracks.len() as i64 == limit {
        page.tracks
            .iter()
            .map(|track| track.played_at)
            .min()
            .and_then(|oldest| oldest.checked_sub_signed(Duration::seconds(1)))
    } else {
        None
    };

    Ok(Json(LastFmImportSummary {
        fetched: outcome.fetched,
        imported: outcome.imported,
        duplicates: outcome.duplicates,
        skipped: outcome.skipped,
        next_before,
    }))
}

pub async fn sync_lastfm(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<LastFmImportSummary>, AppError> {
    let connection = db::lastfm_connection(&state.pool, user.id)
        .await?
        .ok_or_else(|| AppError::Validation("connect Last.fm first".to_owned()))?;
    let api_key = lastfm_api_key(&state)?;
    let imports_private = user_imports_private(&state, user.id).await?;

    let mut tracks = Vec::new();
    if let Some(newest_played_at) = connection.newest_played_at {
        let from = Some(newest_played_at.timestamp());
        let mut page_number = 1;
        loop {
            let page = lastfm::recent_tracks(
                &state.http,
                &state.config.lastfm_api_url,
                api_key,
                lastfm::RecentTracksQuery {
                    username: &connection.lastfm_username,
                    limit: LASTFM_SYNC_PAGE_LIMIT,
                    page: Some(page_number),
                    from,
                    to: None,
                },
            )
            .await
            .map_err(map_lastfm_error)?;
            tracks.extend(page.tracks);
            if tracks.len() >= LASTFM_MAX_SYNC_TRACKS
                || page_number >= page.total_pages
                || page_number >= LASTFM_MAX_SYNC_PAGES
            {
                break;
            }
            page_number += 1;
        }
        tracks.truncate(LASTFM_MAX_SYNC_TRACKS);
    } else {
        let page = lastfm::recent_tracks(
            &state.http,
            &state.config.lastfm_api_url,
            api_key,
            lastfm::RecentTracksQuery {
                username: &connection.lastfm_username,
                limit: LASTFM_IMPORT_LIMIT as u16,
                page: Some(1),
                from: None,
                to: None,
            },
        )
        .await
        .map_err(map_lastfm_error)?;
        tracks = page.tracks;
    }

    let outcome = import_lastfm_tracks(&state, user.id, &tracks, api_key, imports_private).await?;
    Ok(Json(LastFmImportSummary {
        fetched: outcome.fetched,
        imported: outcome.imported,
        duplicates: outcome.duplicates,
        skipped: outcome.skipped,
        next_before: None,
    }))
}

async fn build_lastfm_status(state: &AppState, user_id: i64) -> Result<LastFmStatus, AppError> {
    let connection = db::lastfm_connection(&state.pool, user_id).await?;
    let imported_scrobbles = db::lastfm_imported_count(&state.pool, user_id).await?;
    Ok(LastFmStatus {
        configured: state.config.lastfm_api_key.is_some(),
        connection,
        imported_scrobbles,
    })
}

struct ImportOutcome {
    fetched: usize,
    imported: usize,
    duplicates: usize,
    skipped: usize,
}

async fn import_lastfm_tracks(
    state: &AppState,
    user_id: i64,
    tracks: &[LastFmTrack],
    api_key: &str,
    imports_private: bool,
) -> Result<ImportOutcome, AppError> {
    let fetched = tracks.len();
    let newest_played_at = tracks.iter().map(|track| track.played_at).max();
    let oldest_played_at = tracks.iter().map(|track| track.played_at).min();

    let mut seen = HashSet::new();
    let mut unique = Vec::new();
    for track in tracks {
        if seen.insert(track_key(track)) {
            unique.push(track.clone());
        }
    }
    let keys = unique.iter().map(track_key).collect::<Vec<_>>();
    let results = stream::iter(unique.into_iter().map(|track| {
        let state = state.clone();
        let api_key = api_key.to_owned();
        async move { resolve_lastfm_track(&state, &api_key, &track).await }
    }))
    .buffered(LASTFM_CONCURRENCY)
    .collect::<Vec<_>>()
    .await;

    let mut resolved = HashMap::new();
    for (key, result) in keys.into_iter().zip(results) {
        if let Some(track) = result? {
            resolved.insert(key, track);
        }
    }

    let now = Utc::now();
    let mut outcome = ImportOutcome {
        fetched,
        imported: 0,
        duplicates: 0,
        skipped: 0,
    };
    for track in tracks.iter().rev() {
        let Some(prepared) = resolved.get(&track_key(track)) else {
            outcome.skipped += 1;
            continue;
        };
        if track.played_at > now + Duration::minutes(5) {
            outcome.skipped += 1;
            continue;
        }
        let external_id = interop::external_id(track.played_at, &prepared.artist, &prepared.title);
        let (_, created) = db::insert_scrobble(
            &state.pool,
            db::NewScrobble {
                user_id,
                track: prepared,
                played_at: track.played_at,
                listened_s: prepared.duration_s,
                source: "lastfm",
                external_id: Some(&external_id),
                is_private: imports_private,
            },
        )
        .await?;
        if created {
            outcome.imported += 1;
        } else {
            outcome.duplicates += 1;
        }
    }

    db::record_lastfm_import(&state.pool, user_id, newest_played_at, oldest_played_at).await?;
    Ok(outcome)
}

async fn resolve_lastfm_track(
    state: &AppState,
    api_key: &str,
    track: &LastFmTrack,
) -> Result<Option<TrackInput>, AppError> {
    let artist = track.artist.trim();
    let title = track.title.trim();
    if artist.is_empty() || title.is_empty() {
        return Ok(None);
    }

    let known = db::find_known_track(&state.pool, artist, title).await?;
    let (duration_s, album, cover_url) = if let Some(known) = known {
        (
            known.duration_s,
            track.album.trim().to_owned(),
            track.cover_url.clone().or(known.cover_url),
        )
    } else {
        let Some(info) = lastfm::track_info(
            &state.http,
            &state.config.lastfm_api_url,
            api_key,
            artist,
            title,
        )
        .await
        .map_err(map_lastfm_error)?
        else {
            return Ok(None);
        };
        let album = if track.album.trim().is_empty() {
            info.album.unwrap_or_default()
        } else {
            track.album.trim().to_owned()
        };
        (
            info.duration_s,
            album,
            track.cover_url.clone().or(info.cover_url),
        )
    };

    let album = if album.chars().count() > 200 {
        album.chars().take(200).collect()
    } else {
        album
    };
    let cover_url =
        cover_url.filter(|url| url.starts_with("https://") && url.chars().count() <= 2048);
    let prepared = match (TrackInput {
        number: String::new(),
        title: title.to_owned(),
        artist: artist.to_owned(),
        subtitle: None,
        album,
        year: None,
        duration_s,
        cover_url,
        source: crate::domain::track::TrackSource::Catalog,
        external_id: None,
    })
    .normalized()
    {
        Ok(track) => track,
        Err(_) => return Ok(None),
    };
    if scrobble::validate(prepared.duration_s, prepared.duration_s).is_err() {
        return Ok(None);
    }
    Ok(Some(prepared))
}

fn track_key(track: &LastFmTrack) -> (String, String) {
    (
        track.artist.trim().to_lowercase(),
        track.title.trim().to_lowercase(),
    )
}

fn validate_lastfm_username(raw: &str) -> Result<String, AppError> {
    let username = raw.trim();
    let length = username.chars().count();
    if !(1..=100).contains(&length)
        || username
            .chars()
            .any(|character| character.is_whitespace() || character.is_control())
    {
        return Err(AppError::Validation(
            "Last.fm username must be between 1 and 100 characters without spaces".to_owned(),
        ));
    }
    Ok(username.to_owned())
}

fn lastfm_api_key(state: &AppState) -> Result<&str, AppError> {
    state
        .config
        .lastfm_api_key
        .as_deref()
        .ok_or(AppError::IntegrationNotConfigured(
            "Last.fm import is not configured on this server",
        ))
}

async fn user_imports_private(state: &AppState, user_id: i64) -> Result<bool, AppError> {
    db::user_imports_private(&state.pool, user_id)
        .await?
        .ok_or(AppError::Unauthorized)
}

fn map_spotify_import_error(error: SpotifyImportError) -> AppError {
    match error {
        SpotifyImportError::InvalidJson => {
            AppError::Validation("file is not a valid Spotify streaming history export".to_owned())
        }
        SpotifyImportError::TooManyEntries { max } => {
            AppError::Validation(format!("Spotify export must contain at most {max} entries"))
        }
    }
}

fn map_lastfm_error(error: LastFmError) -> AppError {
    match error {
        LastFmError::UserNotFound => AppError::NotFound("Last.fm user"),
        LastFmError::RateLimited => AppError::ExternalService("Last.fm rate limit exceeded"),
        LastFmError::RequestFailed => AppError::ExternalService("Last.fm is unavailable"),
        LastFmError::UnexpectedResponse => {
            AppError::ExternalService("Last.fm returned an unexpected response")
        }
    }
}
