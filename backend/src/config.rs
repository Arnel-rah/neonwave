use std::{env, path::Path};

use thiserror::Error;

#[derive(Debug)]
pub struct Config {
    pub database_url: String,
    pub allowed_origin: String,
    pub port: u16,
}

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("failed to read backend/.env: {0}")]
    Dotenv(#[from] dotenvy::Error),
    #[error("missing required environment variable {0}")]
    Missing(&'static str),
    #[error("PORT must be a valid port number: {0}")]
    InvalidPort(#[from] std::num::ParseIntError),
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        let env_path = Path::new(env!("CARGO_MANIFEST_DIR")).join(".env");
        if env_path.is_file() {
            dotenvy::from_path(env_path)?;
        }

        let database_url =
            env::var("DATABASE_URL").map_err(|_| ConfigError::Missing("DATABASE_URL"))?;
        let allowed_origin =
            env::var("ALLOWED_ORIGIN").map_err(|_| ConfigError::Missing("ALLOWED_ORIGIN"))?;
        let port = env::var("PORT")
            .unwrap_or_else(|_| "8080".to_owned())
            .parse()?;

        Ok(Self {
            database_url,
            allowed_origin,
            port,
        })
    }
}
