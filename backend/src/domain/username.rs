const RESERVED: [&str; 5] = ["admin", "auralis", "auralus", "me", "api"];

pub fn validate(raw: &str) -> Result<String, &'static str> {
    let name = raw.trim();

    if !(3..=30).contains(&name.len()) {
        return Err("username must be between 3 and 30 characters");
    }
    if !name
        .bytes()
        .all(|b| matches!(b, b'a'..=b'z' | b'0'..=b'9' | b'_' | b'-'))
    {
        return Err("username may only contain lowercase letters, digits, '_' and '-'");
    }
    if RESERVED.contains(&name) {
        return Err("this username is reserved");
    }

    Ok(name.to_owned())
}

#[cfg(test)]
mod tests {
    use super::validate;

    #[test]
    fn accepts_valid_usernames() {
        assert_eq!(validate("nel").unwrap(), "nel");
        assert_eq!(validate("  nel_rah-01 ").unwrap(), "nel_rah-01");
    }

    #[test]
    fn rejects_bad_length() {
        assert!(validate("ab").is_err());
        assert!(validate(&"a".repeat(31)).is_err());
    }

    #[test]
    fn rejects_invalid_characters() {
        assert!(validate("Nel").is_err());
        assert!(validate("nel rah").is_err());
        assert!(validate("né").is_err());
    }

    #[test]
    fn rejects_reserved_names() {
        for name in ["admin", "auralis", "auralus", "me", "api"] {
            // "me" est trop court : il échoue déjà sur la longueur, ce qui suffit.
            assert!(validate(name).is_err(), "{name} should be rejected");
        }
    }
}
