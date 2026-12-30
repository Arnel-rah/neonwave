use std::collections::HashSet;

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};

use crate::{
    auth::{AuthUser, OptionalAuthUser},
    db::{
        self, PlaylistOwner, PlaylistRecord, PlaylistSummary, PlaylistTrackRow, PublicPlaylist,
        TrackRow,
    },
    domain::track::TrackInput,
    error::AppError,
    extract::ApiJson,
    state::AppState,
};

const MAX_NAME_CHARS: usize = 100;
const MAX_DESCRIPTION_CHARS: usize = 500;
const MAX_IMPORT_TRACKS: usize = 200;
const DEFAULT_DISCOVER_LIMIT: i64 = 30;
const MAX_DISCOVER_LIMIT: i64 = 100;

#[derive(Serialize)]
pub struct PlaylistList {
    pub items: Vec<PlaylistSummary>,
}

#[derive(Serialize)]
pub struct PublicPlaylistList {
    pub items: Vec<PublicPlaylist>,
}

#[derive(Serialize)]
pub struct PlaylistTrackItem {
    pub position: i64,
    pub added_at: chrono::DateTime<chrono::Utc>,
    #[serde(flatten)]
    pub track: TrackRow,
}

#[derive(Serialize)]
pub struct PlaylistDetail {
    #[serde(flatten)]
    playlist: PlaylistSummary,
    owner: PlaylistOwner,
    tracks: Vec<PlaylistTrackItem>,
}

fn validate_name(raw: &str) -> Result<String, AppError> {
    let name = raw.trim();
    if !(1..=MAX_NAME_CHARS).contains(&name.chars().count()) {
        return Err(AppError::Validation(
            "name must be between 1 and 100 characters".to_owned(),
        ));
    }
    Ok(name.to_owned())
}

fn validate_description(raw: &str) -> Result<String, AppError> {
    let description = raw.trim();
    if description.chars().count() > MAX_DESCRIPTION_CHARS {
        return Err(AppError::Validation(
            "description must be at most 500 characters".to_owned(),
        ));
    }
    Ok(description.to_owned())
}

fn validate_track(track: TrackInput) -> Result<TrackInput, AppError> {
    track
        .normalized()
        .map_err(|message| AppError::Validation(message.to_owned()))
}

fn track_item_from_row(row: PlaylistTrackRow) -> PlaylistTrackItem {
    PlaylistTrackItem {
        position: row.position,
        added_at: row.added_at,
        track: TrackRow {
            id: row.track_id,
            track_number: row.track_number,
            title: row.title,
            artist: row.artist,
            subtitle: row.subtitle,
            album: row.album,
            year: row.year,
            duration_s: row.duration_s,
            cover_url: row.cover_url,
            source: row.source,
            external_id: row.external_id,
        },
    }
}

async fn owned_playlist(
    state: &AppState,
    user_id: i64,
    playlist_id: i64,
) -> Result<PlaylistRecord, AppError> {
    let playlist = db::find_playlist(&state.pool, playlist_id)
        .await?
        .ok_or(AppError::NotFound("playlist"))?;
    if playlist.user_id != user_id {
        return Err(AppError::Forbidden);
    }
    Ok(playlist)
}

pub async fn list(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<PlaylistList>, AppError> {
    let items = db::playlists_for_user(&state.pool, user.id, false).await?;
    Ok(Json(PlaylistList { items }))
}

#[derive(Deserialize)]
pub struct DiscoverQuery {
    limit: Option<i64>,
}

pub async fn discover(
    State(state): State<AppState>,
    Query(query): Query<DiscoverQuery>,
) -> Result<Json<PublicPlaylistList>, AppError> {
    let limit = query
        .limit
        .unwrap_or(DEFAULT_DISCOVER_LIMIT)
        .clamp(1, MAX_DISCOVER_LIMIT);
    let items = db::public_playlists(&state.pool, limit).await?;
    Ok(Json(PublicPlaylistList { items }))
}

#[derive(Deserialize)]
pub struct CreateBody {
    name: String,
    #[serde(default)]
    description: String,
    #[serde(default = "default_public")]
    is_public: bool,
}

fn default_public() -> bool {
    true
}

pub async fn create(
    State(state): State<AppState>,
    user: AuthUser,
    ApiJson(body): ApiJson<CreateBody>,
) -> Result<(StatusCode, Json<PlaylistSummary>), AppError> {
    let name = validate_name(&body.name)?;
    let description = validate_description(&body.description)?;
    let playlist =
        db::create_playlist(&state.pool, user.id, &name, &description, body.is_public).await?;
    Ok((StatusCode::CREATED, Json(playlist)))
}

pub async fn detail(
    State(state): State<AppState>,
    OptionalAuthUser(viewer): OptionalAuthUser,
    Path(playlist_id): Path<i64>,
) -> Result<Json<PlaylistDetail>, AppError> {
    let playlist = db::find_playlist(&state.pool, playlist_id)
        .await?
        .ok_or(AppError::NotFound("playlist"))?;
    let owner = db::playlist_owner(&state.pool, playlist.user_id)
        .await?
        .ok_or(AppError::NotFound("user"))?;
    if (!playlist.is_public || !owner.is_public) && viewer != Some(playlist.user_id) {
        return Err(AppError::Forbidden);
    }

    let summary = db::playlist_summary(&state.pool, playlist_id)
        .await?
        .ok_or(AppError::NotFound("playlist"))?;
    let tracks = db::playlist_tracks(&state.pool, playlist_id)
        .await?
        .into_iter()
        .map(track_item_from_row)
        .collect();

    Ok(Json(PlaylistDetail {
        playlist: summary,
        owner,
        tracks,
    }))
}

#[derive(Deserialize)]
pub struct UpdateBody {
    name: Option<String>,
    description: Option<String>,
    is_public: Option<bool>,
}

pub async fn update(
    State(state): State<AppState>,
    user: AuthUser,
    Path(playlist_id): Path<i64>,
    ApiJson(body): ApiJson<UpdateBody>,
) -> Result<Json<PlaylistSummary>, AppError> {
    owned_playlist(&state, user.id, playlist_id).await?;

    let name = body.name.as_deref().map(validate_name).transpose()?;
    let description = body
        .description
        .as_deref()
        .map(validate_description)
        .transpose()?;

    if name.is_none() && description.is_none() && body.is_public.is_none() {
        return Err(AppError::Validation(
            "provide at least one field to update".to_owned(),
        ));
    }

    let updated = db::update_playlist(
        &state.pool,
        playlist_id,
        name.as_deref(),
        description.as_deref(),
        body.is_public,
    )
    .await?
    .ok_or(AppError::NotFound("playlist"))?;

    Ok(Json(updated))
}

pub async fn remove(
    State(state): State<AppState>,
    user: AuthUser,
    Path(playlist_id): Path<i64>,
) -> Result<StatusCode, AppError> {
    owned_playlist(&state, user.id, playlist_id).await?;
    db::delete_playlist(&state.pool, playlist_id).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct TrackBody {
    track: TrackInput,
}

#[derive(Serialize)]
pub struct TrackAdded {
    track_id: i64,
    added: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    position: Option<i64>,
}

pub async fn add_track(
    State(state): State<AppState>,
    user: AuthUser,
    Path(playlist_id): Path<i64>,
    ApiJson(body): ApiJson<TrackBody>,
) -> Result<(StatusCode, Json<TrackAdded>), AppError> {
    owned_playlist(&state, user.id, playlist_id).await?;
    let track = validate_track(body.track)?;
    let track_id = db::upsert_track(&state.pool, &track).await?;
    let position = db::add_playlist_track(&state.pool, playlist_id, track_id).await?;
    let added = position.is_some();

    Ok((
        if added {
            StatusCode::CREATED
        } else {
            StatusCode::OK
        },
        Json(TrackAdded {
            track_id,
            added,
            position,
        }),
    ))
}

#[derive(Deserialize)]
pub struct ImportBody {
    tracks: Vec<TrackInput>,
}

#[derive(Serialize)]
pub struct ImportedTracks {
    added: usize,
    skipped: usize,
    track_ids: Vec<i64>,
}

pub async fn import_tracks(
    State(state): State<AppState>,
    user: AuthUser,
    Path(playlist_id): Path<i64>,
    ApiJson(body): ApiJson<ImportBody>,
) -> Result<(StatusCode, Json<ImportedTracks>), AppError> {
    owned_playlist(&state, user.id, playlist_id).await?;
    if body.tracks.is_empty() {
        return Err(AppError::Validation(
            "tracks must contain at least one track".to_owned(),
        ));
    }
    if body.tracks.len() > MAX_IMPORT_TRACKS {
        return Err(AppError::Validation(
            "tracks must contain at most 200 tracks".to_owned(),
        ));
    }

    let tracks = body
        .tracks
        .into_iter()
        .map(validate_track)
        .collect::<Result<Vec<_>, _>>()?;

    let mut added = 0;
    let mut skipped = 0;
    let mut track_ids = Vec::with_capacity(tracks.len());

    for track in tracks {
        let track_id = db::upsert_track(&state.pool, &track).await?;
        if db::add_playlist_track(&state.pool, playlist_id, track_id)
            .await?
            .is_some()
        {
            added += 1;
        } else {
            skipped += 1;
        }
        track_ids.push(track_id);
    }

    Ok((
        StatusCode::CREATED,
        Json(ImportedTracks {
            added,
            skipped,
            track_ids,
        }),
    ))
}

pub async fn remove_track(
    State(state): State<AppState>,
    user: AuthUser,
    Path((playlist_id, track_id)): Path<(i64, i64)>,
) -> Result<StatusCode, AppError> {
    owned_playlist(&state, user.id, playlist_id).await?;
    db::remove_playlist_track(&state.pool, playlist_id, track_id).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct ReorderBody {
    track_ids: Vec<i64>,
}

pub async fn reorder(
    State(state): State<AppState>,
    user: AuthUser,
    Path(playlist_id): Path<i64>,
    ApiJson(body): ApiJson<ReorderBody>,
) -> Result<StatusCode, AppError> {
    owned_playlist(&state, user.id, playlist_id).await?;

    let existing: HashSet<i64> = db::playlist_track_ids(&state.pool, playlist_id)
        .await?
        .into_iter()
        .collect();
    let provided: HashSet<i64> = body.track_ids.iter().copied().collect();

    if body.track_ids.len() != existing.len()
        || provided.len() != body.track_ids.len()
        || provided != existing
    {
        return Err(AppError::Validation(
            "track_ids must list every track in the playlist exactly once".to_owned(),
        ));
    }

    db::reorder_playlist_tracks(&state.pool, playlist_id, &body.track_ids).await?;
    Ok(StatusCode::NO_CONTENT)
}
