use std::net::SocketAddr;

use auralus_api::{build_app, config::Config, state::AppState};
use axum::http::HeaderValue;
use sqlx::postgres::PgPoolOptions;
use tracing_subscriber::EnvFilter;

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
