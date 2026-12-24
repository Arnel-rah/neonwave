pub const MAX_EMAIL_LENGTH: usize = 254;

pub fn normalize(raw: &str) -> Result<String, &'static str> {
    let email = raw.trim().to_ascii_lowercase();

    if email.is_empty() {
        return Err("email is required");
    }
    if email.len() > MAX_EMAIL_LENGTH {
        return Err("email is too long");
    }

    let Some((local, domain)) = email.split_once('@') else {
        return Err("invalid email address");
    };
    if local.is_empty()
        || local.len() > 64
        || domain.is_empty()
        || domain.contains('@')
        || !domain.contains('.')
    {
        return Err("invalid email address");
    }
    if local.starts_with('.')
        || local.ends_with('.')
        || local.contains("..")
        || !local
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"!#$%&'*+/=?^_`{|}~.-".contains(&b))
    {
        return Err("invalid email address");
    }
    if !domain.split('.').all(|label| {
        !label.is_empty()
            && label.len() <= 63
            && !label.starts_with('-')
            && !label.ends_with('-')
            && label
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-')
    }) {
        return Err("invalid email address");
    }

    Ok(email)
}

#[cfg(test)]
mod tests {
    use super::normalize;

    #[test]
    fn normalizes_case_and_whitespace() {
        assert_eq!(
            normalize("  Nel.User+music@Example.COM ").unwrap(),
            "nel.user+music@example.com"
        );
    }

    #[test]
    fn accepts_common_addresses() {
        assert_eq!(normalize("a@b.co").unwrap(), "a@b.co");
        assert_eq!(
            normalize("first_last-1@sub.example.org").unwrap(),
            "first_last-1@sub.example.org"
        );
    }

    #[test]
    fn rejects_malformed_addresses() {
        for email in [
            "",
            "nel",
            "nel@",
            "@example.com",
            "nel@@example.com",
            "nel@example",
            "nel@.example.com",
            "nel@example..com",
            "nel@-example.com",
            "nel@example-.com",
            ".nel@example.com",
            "nel.@example.com",
            "ne..l@example.com",
            "nel rah@example.com",
            "nel@exam ple.com",
        ] {
            assert!(normalize(email).is_err(), "{email} should be rejected");
        }
    }

    #[test]
    fn rejects_overlong_addresses() {
        let local = "a".repeat(65);
        assert!(normalize(&format!("{local}@example.com")).is_err());
        let domain = format!("{}.com", "a".repeat(64));
        assert!(normalize(&format!("nel@{domain}")).is_err());
        let long_domain = format!(
            "{}.com",
            [
                "a".repeat(63),
                "b".repeat(63),
                "c".repeat(63),
                "d".repeat(62)
            ]
            .join(".")
        );
        assert!(normalize(&format!("nel@{long_domain}")).is_err());
    }
}
