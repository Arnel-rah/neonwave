use std::sync::LazyLock;

use argon2::{
    Argon2, PasswordHash, PasswordHasher, PasswordVerifier,
    password_hash::{SaltString, rand_core::OsRng},
};

pub const MIN_PASSWORD_LENGTH: usize = 8;
pub const MAX_PASSWORD_LENGTH: usize = 128;

static DUMMY_HASH: LazyLock<String> =
    LazyLock::new(|| hash("auralus-dummy-password").expect("dummy password can be hashed"));

pub fn validate(password: &str) -> Result<(), &'static str> {
    let length = password.chars().count();
    if length < MIN_PASSWORD_LENGTH {
        return Err("password must be at least 8 characters");
    }
    if length > MAX_PASSWORD_LENGTH {
        return Err("password must be at most 128 characters");
    }
    if password.trim().is_empty() {
        return Err("password cannot be only whitespace");
    }
    Ok(())
}

pub fn hash(password: &str) -> Result<String, &'static str> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|_| "unable to hash password")
}

pub fn verify(password: &str, encoded_hash: &str) -> bool {
    PasswordHash::new(encoded_hash)
        .map(|parsed| {
            Argon2::default()
                .verify_password(password.as_bytes(), &parsed)
                .is_ok()
        })
        .unwrap_or(false)
}

pub fn verify_with_dummy(password: &str, encoded_hash: Option<&str>) -> bool {
    if let Some(encoded_hash) = encoded_hash {
        return verify(password, encoded_hash);
    }
    let _ = verify(password, DUMMY_HASH.as_str());
    false
}

#[cfg(test)]
mod tests {
    use super::{hash, validate, verify, verify_with_dummy};

    #[test]
    fn validates_password_length_and_whitespace() {
        assert!(validate("correct horse battery").is_ok());
        assert!(validate("12345678").is_ok());
        assert!(validate("short").is_err());
        assert!(validate(&"a".repeat(129)).is_err());
        assert!(validate("        ").is_err());
    }

    #[test]
    fn hashes_and_verifies_passwords() {
        let encoded = hash("correct horse battery").unwrap();
        assert_ne!(encoded, "correct horse battery");
        assert!(encoded.starts_with("$argon2id$"));
        assert!(verify("correct horse battery", &encoded));
        assert!(!verify("wrong password", &encoded));
        assert!(!verify("correct horse battery", "not-a-hash"));
    }

    #[test]
    fn missing_hash_never_verifies() {
        assert!(!verify_with_dummy("correct horse battery", None));
    }
}
