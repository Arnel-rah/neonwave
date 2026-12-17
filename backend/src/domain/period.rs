use chrono::{DateTime, Duration, Utc};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Period {
    Week,
    Month,
    Year,
    All,
}

impl Period {
    pub fn parse(raw: &str) -> Option<Self> {
        match raw {
            "week" => Some(Self::Week),
            "month" => Some(Self::Month),
            "year" => Some(Self::Year),
            "all" => Some(Self::All),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Week => "week",
            Self::Month => "month",
            Self::Year => "year",
            Self::All => "all",
        }
    }

    pub fn since(self, now: DateTime<Utc>) -> Option<DateTime<Utc>> {
        match self {
            Self::Week => Some(now - Duration::days(7)),
            Self::Month => Some(now - Duration::days(30)),
            Self::Year => Some(now - Duration::days(365)),
            Self::All => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use chrono::{Duration, Utc};

    use super::Period;

    #[test]
    fn parses_known_periods_only() {
        assert_eq!(Period::parse("week"), Some(Period::Week));
        assert_eq!(Period::parse("all"), Some(Period::All));
        assert_eq!(Period::parse("decade"), None);
        assert_eq!(Period::parse(""), None);
    }

    #[test]
    fn windows_slide_back_from_now() {
        let now = Utc::now();
        assert_eq!(Period::Week.since(now), Some(now - Duration::days(7)));
        assert_eq!(Period::Month.since(now), Some(now - Duration::days(30)));
        assert_eq!(Period::Year.since(now), Some(now - Duration::days(365)));
        assert_eq!(Period::All.since(now), None);
    }
}
