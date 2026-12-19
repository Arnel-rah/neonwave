mod auth;
mod feed;
mod follows;
mod health;
mod me;
mod now_playing;
mod rate_limit;
mod scrobbles;
mod users;

use axum::{
    Router, middleware,
    routing::{get, post, put},
};

use crate::state::AppState;
use rate_limit::{RateLimitState, RateLimiter, rate_limit_middleware};

pub fn router(state: AppState) -> Router {
    let rate_limit_state = RateLimitState::new(RateLimiter::new(), state.pool.clone());

    let api = Router::new()
        .route("/auth/github/login", get(auth::login))
        .route("/auth/github/callback", get(auth::callback))
        .route("/auth/signup", post(auth::signup))
        .route("/auth/logout", post(auth::logout))
        .route(
            "/me",
            get(me::get_me).patch(me::update_me).delete(me::delete_me),
        )
        .route("/me/export", get(me::export_me))
        .route("/scrobbles", post(scrobbles::create))
        .route(
            "/now-playing",
            put(now_playing::set).delete(now_playing::clear),
        )
        .route(
            "/follows/{pseudo}",
            put(follows::follow).delete(follows::unfollow),
        )
        .route("/feed", get(feed::get_feed))
        .route("/users/{pseudo}", get(users::profile))
        .route("/users/{pseudo}/recent", get(users::recent))
        .route("/users/{pseudo}/stats", get(users::stats))
        .route("/users/{pseudo}/nowplaying", get(users::now_playing))
        .route(
            "/users/{pseudo}/nowplaying/stream",
            get(users::now_playing_stream),
        )
        .layer(middleware::from_fn_with_state(
            rate_limit_state,
            rate_limit_middleware,
        ));

    Router::new()
        .route("/healthz", get(health::health))
        .route("/livez", get(|| async { "ok" }))
        .nest("/api/v1", api)
        .with_state(state)
}
