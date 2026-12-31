mod auth;
mod favorites;
mod feed;
mod follows;
mod friends;
mod health;
mod integrations;
mod jamendo;
mod listenbrainz;
mod me;
mod notifications;
mod now_playing;
mod playlists;
mod rate_limit;
mod scrobbles;
mod trends;
mod users;
mod youtube;

use axum::{
    Router, middleware,
    routing::{delete, get, post, put},
};

use tower_http::limit::RequestBodyLimitLayer;

use crate::state::AppState;
use rate_limit::{RateLimitState, RateLimiter, rate_limit_middleware};

const API_BODY_LIMIT: usize = 16 * 1024;
const LISTENBRAINZ_BODY_LIMIT: usize = 1024 * 1024;
const SPOTIFY_IMPORT_BODY_LIMIT: usize = 64 * 1024 * 1024;

pub fn router(state: AppState) -> Router {
    let rate_limit_state = RateLimitState::new(RateLimiter::new(), state.pool.clone());

    let api = Router::new()
        .route("/auth/github/login", get(auth::login))
        .route("/auth/github/callback", get(auth::callback))
        .route("/auth/register", post(auth::register))
        .route("/auth/login", post(auth::email_login))
        .route("/auth/verify-email", post(auth::verify_email))
        .route("/auth/resend-verification", post(auth::resend_verification))
        .route("/auth/signup", post(auth::signup))
        .route("/auth/logout", post(auth::logout))
        .route(
            "/me",
            get(me::get_me).patch(me::update_me).delete(me::delete_me),
        )
        .route("/me/export", get(me::export_me))
        .route(
            "/me/listenbrainz/tokens",
            get(integrations::list_listenbrainz_tokens)
                .post(integrations::create_listenbrainz_token),
        )
        .route(
            "/me/listenbrainz/tokens/{token_id}",
            delete(integrations::delete_listenbrainz_token),
        )
        .route(
            "/integrations/lastfm",
            get(integrations::lastfm_status)
                .put(integrations::connect_lastfm)
                .delete(integrations::disconnect_lastfm),
        )
        .route(
            "/integrations/lastfm/import",
            post(integrations::import_lastfm),
        )
        .route("/integrations/lastfm/sync", post(integrations::sync_lastfm))
        .route("/scrobbles", post(scrobbles::create))
        .route("/favorites", get(favorites::list).put(favorites::add))
        .route("/favorites/{track_id}", delete(favorites::remove))
        .route("/playlists", get(playlists::list).post(playlists::create))
        .route("/discover/playlists", get(playlists::discover))
        .route("/discover/trends", get(trends::trends))
        .route("/discover/jamendo/tracks", get(jamendo::tracks))
        .route("/discover/jamendo/trends", get(jamendo::trends))
        .route("/discover/youtube/status", get(youtube::status))
        .route("/discover/youtube/search", get(youtube::search))
        .route(
            "/playlists/{playlist_id}",
            get(playlists::detail)
                .patch(playlists::update)
                .delete(playlists::remove),
        )
        .route(
            "/playlists/{playlist_id}/tracks",
            post(playlists::add_track),
        )
        .route(
            "/playlists/{playlist_id}/import",
            post(playlists::import_tracks),
        )
        .route("/playlists/{playlist_id}/order", put(playlists::reorder))
        .route(
            "/playlists/{playlist_id}/tracks/{track_id}",
            delete(playlists::remove_track),
        )
        .route(
            "/now-playing",
            put(now_playing::set).delete(now_playing::clear),
        )
        .route(
            "/follows/{pseudo}",
            put(follows::follow).delete(follows::unfollow),
        )
        .route("/notifications", get(notifications::list))
        .route(
            "/notifications/read-all",
            post(notifications::mark_all_read),
        )
        .route(
            "/notifications/{notification_id}/read",
            post(notifications::mark_read),
        )
        .route("/feed", get(feed::get_feed))
        .route("/friends", get(friends::list))
        .route("/users/{pseudo}", get(users::profile))
        .route("/users/{pseudo}/recent", get(users::recent))
        .route("/users/{pseudo}/stats", get(users::stats))
        .route("/users/{pseudo}/activity", get(users::activity))
        .route("/users/{pseudo}/wrapped", get(users::wrapped))
        .route("/users/{pseudo}/playlists", get(users::playlists))
        .route("/users/{pseudo}/nowplaying", get(users::now_playing))
        .route(
            "/users/{pseudo}/nowplaying/stream",
            get(users::now_playing_stream),
        )
        .layer(RequestBodyLimitLayer::new(API_BODY_LIMIT))
        .layer(middleware::from_fn_with_state(
            rate_limit_state.clone(),
            rate_limit_middleware,
        ));

    let media = Router::new()
        .route("/discover/jamendo/audio/{track_id}", get(jamendo::audio))
        .route("/discover/youtube/audio/{video_id}", get(youtube::audio));

    let spotify_import = Router::new()
        .route(
            "/integrations/spotify/import",
            post(integrations::import_spotify),
        )
        .layer(RequestBodyLimitLayer::new(SPOTIFY_IMPORT_BODY_LIMIT))
        .layer(middleware::from_fn_with_state(
            rate_limit_state,
            rate_limit_middleware,
        ));

    let listenbrainz = Router::new()
        .route("/1/submit-listens", post(listenbrainz::submit_listens))
        .route("/1/validate-token", get(listenbrainz::validate_token))
        .layer(RequestBodyLimitLayer::new(LISTENBRAINZ_BODY_LIMIT));

    Router::new()
        .route("/healthz", get(health::health))
        .route("/livez", get(|| async { "ok" }))
        .nest("/api/v1", api.merge(media).merge(spotify_import))
        .merge(listenbrainz)
        .with_state(state)
}
