mod auth;
mod config;
mod domain;
mod error;
mod routes;
mod state;

use std::net::SocketAddr;

use axum::{
    Router,
    http::{HeaderValue, Method, header},
};
use config::Config;
use sqlx::postgres::PgPoolOptions;
use state::AppState;
use tower_http::{cors::CorsLayer, limit::RequestBodyLimitLayer, trace::TraceLayer};
use tracing_subscriber::EnvFilter;

fn build_app(state: AppState, allowed_origin: HeaderValue) -> Router {
    Router::new()
        .merge(routes::router(state))
        .layer(
            CorsLayer::new()
                .allow_origin(allowed_origin)
                .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE])
                .allow_headers([header::CONTENT_TYPE])
                .allow_credentials(true),
        )
        .layer(RequestBodyLimitLayer::new(16 * 1024))
        .layer(TraceLayer::new_for_http())
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let config = Config::from_env()?;

    tracing_subscriber::fmt()
        .json()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("info,auralus_api=debug")),
        )
        .init();

    let pool = PgPoolOptions::new()
        .max_connections(10)
        .connect(&config.database_url)
        .await?;

    sqlx::migrate!("./migrations").run(&pool).await?;

    let allowed_origin = config.allowed_origin.parse::<HeaderValue>()?;
    let port = config.port;
    let state = AppState::new(pool, config)?;
    let app = build_app(state, allowed_origin);

    let address = SocketAddr::from(([127, 0, 0, 1], port));
    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(%address, "Auralus API listening");
    axum::serve(listener, app).await?;

    Ok(())
}
