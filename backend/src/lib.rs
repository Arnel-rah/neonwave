pub mod auth;
pub mod config;
pub mod db;
pub mod domain;
pub mod error;
pub mod extract;
pub mod routes;
pub mod state;

use axum::{
    Router,
    http::{HeaderValue, Method, header},
};
use tower_http::{cors::CorsLayer, limit::RequestBodyLimitLayer, trace::TraceLayer};

use crate::{config::normalize_origin, state::AppState};

fn normalized_header(value: HeaderValue) -> HeaderValue {
    value
        .to_str()
        .ok()
        .map(normalize_origin)
        .and_then(|origin| HeaderValue::from_str(&origin).ok())
        .unwrap_or(value)
}

pub fn build_app(state: AppState, allowed_origin: HeaderValue) -> Router {
    Router::new()
        .merge(routes::router(state))
        .layer(
            CorsLayer::new()
                .allow_origin(normalized_header(allowed_origin))
                .allow_methods([
                    Method::GET,
                    Method::HEAD,
                    Method::POST,
                    Method::PUT,
                    Method::PATCH,
                    Method::DELETE,
                ])
                .allow_headers([
                    header::AUTHORIZATION,
                    header::CONTENT_TYPE,
                    header::RANGE,
                    header::IF_RANGE,
                ])
                .expose_headers([
                    header::ACCEPT_RANGES,
                    header::CONTENT_LENGTH,
                    header::CONTENT_RANGE,
                ])
                .allow_credentials(true),
        )
        .layer(RequestBodyLimitLayer::new(16 * 1024))
        .layer(TraceLayer::new_for_http())
}
