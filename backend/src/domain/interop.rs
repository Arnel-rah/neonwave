use chrono::{DateTime, Utc};
use sha2::{Digest, Sha256};
use uuid::Uuid;

pub const LISTENBRAINZ_TOKEN_PREFIX: &str = "nw_lb_";
const LISTENBRAINZ_DISPLAY_PREFIX_LEN: usize = 12;

pub fn generate_listenbrainz_token() -> String {
    format!(
        "{LISTENBRAINZ_TOKEN_PREFIX}{}{}",
        Uuid::new_v4().simple(),
        Uuid::new_v4().simple()
    )
}

pub fn token_display_prefix(token: &str) -> String {
    token
        .chars()
        .take(LISTENBRAINZ_DISPLAY_PREFIX_LEN)
        .collect()
}

pub fn hash_token(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

pub fn external_id(played_at: DateTime<Utc>, artist: &str, title: &str) -> String {
    format!(
        "{}:{}:{}",
        played_at.timestamp(),
        normalize(artist),
        normalize(title)
    )
}

fn normalize(value: &str) -> String {
    value
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generates_prefixed_unique_tokens() {
        let first = generate_listenbrainz_token();
        let second = generate_listenbrainz_token();
        assert!(first.starts_with("nw_lb_"));
        assert_eq!(first.len(), 6 + 64);
        assert_ne!(first, second);
        assert_eq!(token_display_prefix(&first).len(), 12);
    }

    #[test]
    fn hashes_tokens_deterministically_with_sha256() {
        let hash = hash_token("nw_lb_test");
        assert_eq!(hash.len(), 32);
        assert_eq!(hash, hash_token("nw_lb_test"));
        assert_ne!(hash, hash_token("nw_lb_other"));
    }

    #[test]
    fn external_ids_ignore_case_and_extra_whitespace() {
        let played_at = DateTime::from_timestamp(1_700_000_000, 0).unwrap();
        assert_eq!(
            external_id(played_at, "  Radiohead ", "Karma   Police"),
            external_id(played_at, "radiohead", "karma police")
        );
        assert_ne!(
            external_id(played_at, "radiohead", "karma police"),
            external_id(
                DateTime::from_timestamp(1_700_000_001, 0).unwrap(),
                "radiohead",
                "karma police"
            )
        );
    }
}
