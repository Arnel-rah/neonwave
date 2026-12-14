use serde::Deserialize;

const MAX_TEXT_CHARS: usize = 200;
const MAX_URL_CHARS: usize = 2048;
const MAX_DURATION_S: i32 = 36_000;

#[derive(Debug, Deserialize)]
pub struct TrackInput {
    pub title: String,
    pub artist: String,
    #[serde(default)]
    pub album: String,
    pub duration_s: i32,
    pub cover_url: Option<String>,
}

impl TrackInput {
    pub fn normalized(mut self) -> Result<Self, &'static str> {
        self.title = self.title.trim().to_owned();
        self.artist = self.artist.trim().to_owned();
        self.album = self.album.trim().to_owned();

        if !(1..=MAX_TEXT_CHARS).contains(&self.title.chars().count()) {
            return Err("title must be between 1 and 200 characters");
        }
        if !(1..=MAX_TEXT_CHARS).contains(&self.artist.chars().count()) {
            return Err("artist must be between 1 and 200 characters");
        }
        if self.album.chars().count() > MAX_TEXT_CHARS {
            return Err("album must be at most 200 characters");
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

        Ok(self)
    }
}

#[cfg(test)]
mod tests {
    use super::TrackInput;

    fn track(cover_url: Option<&str>) -> TrackInput {
        TrackInput {
            title: "  Medicine ".to_owned(),
            artist: "Bring Me The Horizon".to_owned(),
            album: String::new(),
            duration_s: 227,
            cover_url: cover_url.map(str::to_owned),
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
}
