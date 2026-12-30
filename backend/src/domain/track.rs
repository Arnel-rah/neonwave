use serde::{Deserialize, Serialize};

const MAX_TEXT_CHARS: usize = 200;
const MAX_URL_CHARS: usize = 2048;
const MAX_NUMBER_CHARS: usize = 16;
const MIN_YEAR: i32 = 1000;
const MAX_YEAR: i32 = 9999;
const MAX_DURATION_S: i32 = 36_000;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum TrackSource {
    #[default]
    Catalog,
    Youtube,
}

impl TrackSource {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Catalog => "catalog",
            Self::Youtube => "youtube",
        }
    }
}

pub fn is_youtube_video_id(value: &str) -> bool {
    value.len() == 11
        && value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-')
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct TrackInput {
    #[serde(default)]
    pub number: String,
    pub title: String,
    pub artist: String,
    #[serde(default)]
    pub subtitle: Option<String>,
    #[serde(default)]
    pub album: String,
    #[serde(default)]
    pub year: Option<i32>,
    pub duration_s: i32,
    pub cover_url: Option<String>,
    #[serde(default)]
    pub source: TrackSource,
    #[serde(default)]
    pub external_id: Option<String>,
}

impl TrackInput {
    pub fn normalized(mut self) -> Result<Self, &'static str> {
        self.number = self.number.trim().to_owned();
        self.title = self.title.trim().to_owned();
        self.artist = self.artist.trim().to_owned();
        self.album = self.album.trim().to_owned();
        self.subtitle = self
            .subtitle
            .map(|subtitle| subtitle.trim().to_owned())
            .filter(|subtitle| !subtitle.is_empty());

        if self.number.chars().count() > MAX_NUMBER_CHARS {
            return Err("number must be at most 16 characters");
        }
        if !(1..=MAX_TEXT_CHARS).contains(&self.title.chars().count()) {
            return Err("title must be between 1 and 200 characters");
        }
        if !(1..=MAX_TEXT_CHARS).contains(&self.artist.chars().count()) {
            return Err("artist must be between 1 and 200 characters");
        }
        if let Some(subtitle) = &self.subtitle
            && subtitle.chars().count() > MAX_TEXT_CHARS
        {
            return Err("subtitle must be at most 200 characters");
        }
        if self.album.chars().count() > MAX_TEXT_CHARS {
            return Err("album must be at most 200 characters");
        }
        if let Some(year) = self.year
            && !(MIN_YEAR..=MAX_YEAR).contains(&year)
        {
            return Err("year must be between 1000 and 9999");
        }
        if !(1..=MAX_DURATION_S).contains(&self.duration_s) {
            return Err("duration_s must be between 1 and 36000");
        }

        self.cover_url = self
            .cover_url
            .map(|url| url.trim().to_owned())
            .filter(|url| !url.is_empty());
        if let Some(url) = &self.cover_url
            && (!url.starts_with("https://") || url.chars().count() > MAX_URL_CHARS)
        {
            return Err("cover_url must be an https URL of at most 2048 characters");
        }

        self.external_id = self
            .external_id
            .map(|external_id| external_id.trim().to_owned())
            .filter(|external_id| !external_id.is_empty());

        match self.source {
            TrackSource::Youtube => {
                let Some(external_id) = self.external_id.as_deref() else {
                    return Err("external_id is required for youtube tracks");
                };
                if !is_youtube_video_id(external_id) {
                    return Err("external_id must be an 11 character YouTube video ID");
                }
            }
            TrackSource::Catalog => {
                if self.external_id.is_some() {
                    return Err("external_id is only allowed for youtube tracks");
                }
            }
        }

        Ok(self)
    }
}

#[cfg(test)]
mod tests {
    use super::{TrackInput, TrackSource};

    fn track(cover_url: Option<&str>) -> TrackInput {
        TrackInput {
            number: String::new(),
            title: "  Medicine ".to_owned(),
            artist: "Bring Me The Horizon".to_owned(),
            subtitle: None,
            album: String::new(),
            year: None,
            duration_s: 227,
            cover_url: cover_url.map(str::to_owned),
            source: TrackSource::Catalog,
            external_id: None,
        }
    }

    #[test]
    fn trims_text_and_drops_empty_covers() {
        let normalized = track(Some("  ")).normalized().unwrap();
        assert_eq!(normalized.title, "Medicine");
        assert_eq!(normalized.cover_url, None);
    }

    #[test]
    fn accepts_https_covers_only() {
        assert!(
            track(Some("https://example.com/c.jpg"))
                .normalized()
                .is_ok()
        );
        assert!(
            track(Some("http://example.com/c.jpg"))
                .normalized()
                .is_err()
        );
    }

    #[test]
    fn rejects_empty_titles_and_bad_durations() {
        let mut empty_title = track(None);
        empty_title.title = "   ".to_owned();
        assert!(empty_title.normalized().is_err());

        let mut zero = track(None);
        zero.duration_s = 0;
        assert!(zero.normalized().is_err());
    }

    #[test]
    fn normalizes_optional_metadata() {
        let mut decorated = track(None);
        decorated.number = " 04 ".to_owned();
        decorated.subtitle = Some("  Radio edit ".to_owned());
        decorated.year = Some(2020);
        let normalized = decorated.normalized().unwrap();
        assert_eq!(normalized.number, "04");
        assert_eq!(normalized.subtitle.as_deref(), Some("Radio edit"));
        assert_eq!(normalized.year, Some(2020));

        let mut bad_year = track(None);
        bad_year.year = Some(99);
        assert!(bad_year.normalized().is_err());

        let mut blank_subtitle = track(None);
        blank_subtitle.subtitle = Some("   ".to_owned());
        assert_eq!(blank_subtitle.normalized().unwrap().subtitle, None);
    }

    #[test]
    fn validates_youtube_source_and_external_id() {
        let mut youtube = track(None);
        youtube.source = TrackSource::Youtube;
        youtube.external_id = Some("  dQw4w9WgXcQ ".to_owned());
        let normalized = youtube.normalized().unwrap();
        assert_eq!(normalized.external_id.as_deref(), Some("dQw4w9WgXcQ"));

        let mut missing = track(None);
        missing.source = TrackSource::Youtube;
        assert!(missing.normalized().is_err());

        let mut invalid = track(None);
        invalid.source = TrackSource::Youtube;
        invalid.external_id = Some("short".to_owned());
        assert!(invalid.normalized().is_err());

        let mut catalog_with_id = track(None);
        catalog_with_id.external_id = Some("dQw4w9WgXcQ".to_owned());
        assert!(catalog_with_id.normalized().is_err());
    }
}
