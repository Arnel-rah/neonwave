mod auth;
mod health;
mod me;

use axum::{
    Router,
    routing::{get, post},
};

use crate::state::AppState;

pub fn router(state: AppState) -> Router {
    let api = Router::new()
        .route("/auth/github/login", get(auth::login))
        .route("/auth/github/callback", get(auth::callback))
        .route("/auth/signup", post(auth::signup))
        .route("/auth/logout", post(auth::logout))
        .route("/me", get(me::get_me).delete(me::delete_me));

    Router::new()
        .route("/healthz", get(health::health))
        .route("/livez", get(|| async { "ok" }))
        .nest("/api/v1", api)
        .with_state(state)
}
