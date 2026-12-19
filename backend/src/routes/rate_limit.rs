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

fn rate_limit_key(req: &Request) -> String {
    let jar = CookieJar::from_headers(req.headers());
    if let Some(session) = jar.get(SESSION_COOKIE).filter(|c| !c.value().is_empty()) {
        return format!("session:{}", session.value());
    }

    let forwarded = req
        .headers()
        .get("x-forwarded-for")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(',').next())
        .map(str::trim)
        .filter(|ip| !ip.is_empty());
    if let Some(ip) = forwarded {
        return format!("ip:{ip}");
    }

    if let Some(ip) = req
        .headers()
        .get("x-real-ip")
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|ip| !ip.is_empty())
    {
        return format!("ip:{ip}");
    }

    "ip:unknown".to_owned()
}

pub async fn rate_limit_middleware(
    State(limiter): State<RateLimiter>,
    req: Request,
    next: Next,
) -> Response {
    let now_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let window = now_secs / WINDOW_SECS;
    let reset_in = WINDOW_SECS - (now_secs % WINDOW_SECS);

    let key = rate_limit_key(&req);
    let count = limiter.hit(&key, window);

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
