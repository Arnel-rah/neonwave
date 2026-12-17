mod auth;
mod health;
mod me;
mod now_playing;
mod scrobbles;
mod users;

use axum::{
    Router,
    routing::{get, post, put},
};

use crate::state::AppState;

pub fn router(state: AppState) -> Router {
    let api = Router::new()
        .route("/auth/github/login", get(auth::login))
        .route("/auth/github/callback", get(auth::callback))
        .route("/auth/signup", post(auth::signup))
        .route("/auth/logout", post(auth::logout))
        .route("/me", get(me::get_me).delete(me::delete_me))
        .route("/scrobbles", post(scrobbles::create))
        .route(
            "/now-playing",
            put(now_playing::set).delete(now_playing::clear),
        )
        .route("/users/{pseudo}", get(users::profile))
        .route("/users/{pseudo}/recent", get(users::recent))
        .route("/users/{pseudo}/stats", get(users::stats))
        .route("/users/{pseudo}/nowplaying", get(users::now_playing));

    Router::new()
        .route("/healthz", get(health::health))
        .route("/livez", get(|| async { "ok" }))
        .nest("/api/v1", api)
        .with_state(state)
}
