mod auth;
mod favorites;
mod feed;
mod follows;
mod friends;
mod health;
mod jamendo;
mod me;
mod now_playing;
mod playlists;
mod rate_limit;
mod scrobbles;
mod trends;
mod users;

use axum::{
    Router, middleware,
    routing::{delete, get, post, put},
};

use crate::state::AppState;
use rate_limit::{RateLimitState, RateLimiter, rate_limit_middleware};

pub fn router(state: AppState) -> Router {
    let rate_limit_state = RateLimitState::new(RateLimiter::new(), state.pool.clone());

    let api = Router::new()
        .route("/auth/github/login", get(auth::login))
        .route("/auth/github/callback", get(auth::callback))
        .route("/auth/register", post(auth::register))
        .route("/auth/login", post(auth::email_login))
        .route("/auth/signup", post(auth::signup))
        .route("/auth/logout", post(auth::logout))
        .route(
            "/me",
            get(me::get_me).patch(me::update_me).delete(me::delete_me),
        )
        .route("/me/export", get(me::export_me))
        .route("/scrobbles", post(scrobbles::create))
        .route("/favorites", get(favorites::list).put(favorites::add))
        .route("/favorites/{track_id}", delete(favorites::remove))
        .route("/playlists", get(playlists::list).post(playlists::create))
        .route("/discover/playlists", get(playlists::discover))
        .route("/discover/trends", get(trends::trends))
        .route("/discover/jamendo/tracks", get(jamendo::tracks))
        .route("/discover/jamendo/trends", get(jamendo::trends))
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
        .layer(middleware::from_fn_with_state(
            rate_limit_state,
            rate_limit_middleware,
        ));

    let media = Router::new().route("/discover/jamendo/audio/{track_id}", get(jamendo::audio));

    Router::new()
        .route("/healthz", get(health::health))
        .route("/livez", get(|| async { "ok" }))
        .nest("/api/v1", api.merge(media))
        .with_state(state)
}
