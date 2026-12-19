use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};

use axum::{
    extract::{Request, State},
    http::HeaderValue,
    middleware::Next,
    response::{IntoResponse, Response},
};
use axum_extra::extract::cookie::CookieJar;
use sqlx::PgPool;
use uuid::Uuid;

use crate::{auth::SESSION_COOKIE, error::AppError};

pub const MAX_REQUESTS_PER_MINUTE: u32 = 60;
const WINDOW_SECS: u64 = 60;

#[derive(Default)]
struct BucketStore {
    window: u64,
    counts: HashMap<String, u32>,
}

#[derive(Clone, Default)]
pub struct RateLimiter {
    store: Arc<Mutex<BucketStore>>,
}

impl RateLimiter {
    pub fn new() -> Self {
        Self::default()
    }

    fn hit(&self, key: &str, window: u64) -> u32 {
        let mut store = self
            .store
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());

        if store.window != window {
            store.window = window;
            store.counts.clear();
        }

        let count = store.counts.entry(key.to_owned()).or_insert(0);
        *count = count.saturating_add(1);
        *count
    }
}

#[derive(Clone)]
pub struct RateLimitState {
    limiter: RateLimiter,
    pool: PgPool,
}

impl RateLimitState {
    pub fn new(limiter: RateLimiter, pool: PgPool) -> Self {
        Self { limiter, pool }
    }
}

fn session_id(req: &Request) -> Option<Uuid> {
    CookieJar::from_headers(req.headers())
        .get(SESSION_COOKIE)
        .and_then(|cookie| Uuid::parse_str(cookie.value()).ok())
}

fn client_ip(req: &Request) -> Option<String> {
    let forwarded = req
        .headers()
        .get("x-forwarded-for")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(',').next())
        .map(str::trim)
        .filter(|ip| !ip.is_empty());
    if let Some(ip) = forwarded {
        return Some(ip.to_owned());
    }

    req.headers()
        .get("x-real-ip")
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|ip| !ip.is_empty())
        .map(str::to_owned)
}

async fn rate_limit_key(
    session_id: Option<Uuid>,
    client_ip: Option<String>,
    pool: &PgPool,
) -> String {
    if let Some(session_id) = session_id {
        let user_id = sqlx::query_scalar::<_, i64>(
            "SELECT user_id FROM sessions WHERE id = $1 AND expires_at > now()",
        )
        .bind(session_id)
        .fetch_optional(pool)
        .await
        .ok()
        .flatten();
        if let Some(user_id) = user_id {
            return format!("user:{user_id}");
        }
    }

    match client_ip {
        Some(ip) => format!("ip:{ip}"),
        None => "ip:unknown".to_owned(),
    }
}

pub async fn rate_limit_middleware(
    State(state): State<RateLimitState>,
    req: Request,
    next: Next,
) -> Response {
    let now_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let window = now_secs / WINDOW_SECS;
    let reset_in = WINDOW_SECS - (now_secs % WINDOW_SECS);

    let session_id = session_id(&req);
    let client_ip = client_ip(&req);
    let pool = state.pool.clone();
    let key = rate_limit_key(session_id, client_ip, &pool).await;
    let count = state.limiter.hit(&key, window);

    if count > MAX_REQUESTS_PER_MINUTE {
        let mut response = AppError::RateLimited {
            retry_after_s: reset_in,
        }
        .into_response();
        let headers = response.headers_mut();
        headers.insert(
            "x-ratelimit-limit",
            HeaderValue::from(MAX_REQUESTS_PER_MINUTE),
        );
        headers.insert("x-ratelimit-remaining", HeaderValue::from_static("0"));
        headers.insert("x-ratelimit-reset", HeaderValue::from(reset_in));
        return response;
    }

    let remaining = MAX_REQUESTS_PER_MINUTE - count;
    let mut response = next.run(req).await;
    let headers = response.headers_mut();
    headers.insert(
        "x-ratelimit-limit",
        HeaderValue::from(MAX_REQUESTS_PER_MINUTE),
    );
    headers.insert("x-ratelimit-remaining", HeaderValue::from(remaining));
    headers.insert("x-ratelimit-reset", HeaderValue::from(reset_in));
    response
}
