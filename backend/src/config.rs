use std::{env, net::IpAddr, path::Path};

use thiserror::Error;

#[derive(Debug)]
pub struct Config {
    pub database_url: String,
    pub allowed_origin: String,
    pub host: IpAddr,
    pub port: u16,
    pub github_client_id: String,
    pub github_client_secret: String,
    pub api_base_url: String,
    pub cookie_secure: bool,
    pub jamendo_client_id: Option<String>,
    pub lastfm_api_key: Option<String>,
    pub lastfm_api_url: String,
    pub ytdlp_enabled: bool,
    pub ytdlp_path: String,
    pub ytdlp_timeout_seconds: u64,
    pub ytdlp_max_concurrency: usize,
    pub email_verification_enabled: bool,
    pub resend_api_key: Option<String>,
    pub email_from: Option<String>,
    pub resend_api_url: String,
}

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("failed to read backend/.env: {0}")]
    Dotenv(#[from] dotenvy::Error),
    #[error("missing required environment variable {0}")]
    Missing(&'static str),
    #[error("PORT must be a valid port number: {0}")]
    InvalidPort(#[from] std::num::ParseIntError),
    #[error("HOST must be a valid IP address: {0}")]
    InvalidHost(#[from] std::net::AddrParseError),
}

fn required(name: &'static str) -> Result<String, ConfigError> {
    env::var(name).map_err(|_| ConfigError::Missing(name))
}

fn optional(name: &str) -> Option<String> {
    env::var(name)
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

pub fn normalize_origin(origin: &str) -> String {
    origin.trim().trim_end_matches('/').to_owned()
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        let env_path = Path::new(env!("CARGO_MANIFEST_DIR")).join(".env");
        if env_path.is_file() {
            dotenvy::from_path(env_path)?;
        }

        let host: IpAddr = env::var("HOST")
            .unwrap_or_else(|_| "127.0.0.1".to_owned())
            .parse()?;
        let port: u16 = env::var("PORT")
            .unwrap_or_else(|_| "8080".to_owned())
            .parse()?;

        let email_verification_enabled = env::var("EMAIL_VERIFICATION_ENABLED")
            .is_ok_and(|value| matches!(value.trim().to_ascii_lowercase().as_str(), "true" | "1"));
        let resend_api_key = optional("RESEND_API_KEY");
        let email_from = optional("EMAIL_FROM");
        if email_verification_enabled {
            if resend_api_key.is_none() {
                return Err(ConfigError::Missing("RESEND_API_KEY"));
            }
            if email_from.is_none() {
                return Err(ConfigError::Missing("EMAIL_FROM"));
            }
        }

        Ok(Self {
            database_url: required("DATABASE_URL")?,
            allowed_origin: normalize_origin(&required("ALLOWED_ORIGIN")?),
            host,
            port,
            github_client_id: required("GITHUB_CLIENT_ID")?,
            github_client_secret: required("GITHUB_CLIENT_SECRET")?,
            jamendo_client_id: env::var("JAMENDO_CLIENT_ID").ok(),
            lastfm_api_key: env::var("LASTFM_API_KEY")
                .ok()
                .filter(|value| !value.trim().is_empty()),
            lastfm_api_url: env::var("LASTFM_API_URL")
                .unwrap_or_else(|_| "https://ws.audioscrobbler.com/2.0/".to_owned()),
            api_base_url: env::var("API_BASE_URL")
                .unwrap_or_else(|_| format!("http://localhost:{port}")),
            cookie_secure: env::var("COOKIE_SECURE").is_ok_and(|v| v == "true"),
            ytdlp_enabled: env::var("YTDLP_ENABLED").is_ok_and(|value| {
                matches!(value.trim().to_ascii_lowercase().as_str(), "true" | "1")
            }),
            ytdlp_path: env::var("YTDLP_PATH")
                .ok()
                .map(|value| value.trim().to_owned())
                .filter(|value| !value.is_empty())
                .unwrap_or_else(|| "yt-dlp".to_owned()),
            ytdlp_timeout_seconds: env::var("YTDLP_TIMEOUT_SECONDS")
                .ok()
                .and_then(|value| value.parse::<u64>().ok())
                .map(|value| value.clamp(3, 60))
                .unwrap_or(20),
            ytdlp_max_concurrency: env::var("YTDLP_MAX_CONCURRENCY")
                .ok()
                .and_then(|value| value.parse::<usize>().ok())
                .map(|value| value.clamp(1, 8))
                .unwrap_or(2),
            email_verification_enabled,
            resend_api_key,
            email_from,
            resend_api_url: optional("RESEND_API_URL")
                .unwrap_or_else(|| "https://api.resend.com/emails".to_owned()),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::normalize_origin;

    #[test]
    fn normalizes_trailing_slashes_and_whitespace() {
        assert_eq!(
            normalize_origin(" https://prod-auralus.vercel.app/ "),
            "https://prod-auralus.vercel.app"
        );
        assert_eq!(
            normalize_origin("https://prod-auralus.vercel.app"),
            "https://prod-auralus.vercel.app"
        );
    }
}
