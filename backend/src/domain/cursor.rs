use chrono::{DateTime, Utc};

pub fn encode(played_at: DateTime<Utc>, id: i64) -> String {
    format!("{}_{}", played_at.timestamp_micros(), id)
}

pub fn decode(raw: &str) -> Option<(DateTime<Utc>, i64)> {
    let (micros, id) = raw.split_once('_')?;
    let played_at = DateTime::from_timestamp_micros(micros.parse().ok()?)?;
    Some((played_at, id.parse().ok()?))
}

#[cfg(test)]
mod tests {
    use chrono::DateTime;

    use super::{decode, encode};

    #[test]
    fn round_trips() {
        let played_at = DateTime::from_timestamp_micros(1_765_000_000_123_456).unwrap();
        assert_eq!(decode(&encode(played_at, 42)), Some((played_at, 42)));
    }

    #[test]
    fn rejects_garbage() {
        assert_eq!(decode(""), None);
        assert_eq!(decode("abc"), None);
        assert_eq!(decode("1_x"), None);
        assert_eq!(decode("x_1"), None);
    }
}
