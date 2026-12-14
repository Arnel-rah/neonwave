use crate::error::AppError;

pub const MIN_TRACK_DURATION_S: i32 = 30;
pub const MAX_THRESHOLD_S: i32 = 240;
pub const LISTEN_TOLERANCE_S: i32 = 5;

pub fn required_listen_s(duration_s: i32) -> i32 {
    (duration_s / 2).min(MAX_THRESHOLD_S)
}

#[derive(Debug, PartialEq, Eq)]
pub enum Rejection {
    TrackTooShort,
    ListenedTooShort { required_s: i32 },
    ListenedExceedsDuration,
}

pub fn validate(duration_s: i32, listened_s: i32) -> Result<(), Rejection> {
    if duration_s <= MIN_TRACK_DURATION_S {
        return Err(Rejection::TrackTooShort);
    }
    if listened_s > duration_s.saturating_add(LISTEN_TOLERANCE_S) {
        return Err(Rejection::ListenedExceedsDuration);
    }
    let required_s = required_listen_s(duration_s);
    if listened_s < required_s {
        return Err(Rejection::ListenedTooShort { required_s });
    }
    Ok(())
}

impl From<Rejection> for AppError {
    fn from(rejection: Rejection) -> Self {
        match rejection {
            Rejection::TrackTooShort => AppError::ScrobbleTooShort(format!(
                "tracks of {MIN_TRACK_DURATION_S} seconds or less are not scrobbled"
            )),
            Rejection::ListenedTooShort { required_s } => AppError::ScrobbleTooShort(format!(
                "at least {required_s} seconds must be listened to"
            )),
            Rejection::ListenedExceedsDuration => AppError::Validation(format!(
                "listened_s cannot exceed the track duration by more than {LISTEN_TOLERANCE_S} seconds"
            )),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_half_of_the_track() {
        assert_eq!(validate(200, 100), Ok(()));
    }

    #[test]
    fn rejects_less_than_half() {
        assert_eq!(
            validate(200, 99),
            Err(Rejection::ListenedTooShort { required_s: 100 })
        );
    }

    #[test]
    fn odd_durations_round_the_threshold_down() {
        assert_eq!(validate(227, 113), Ok(()));
        assert!(validate(227, 112).is_err());
    }

    #[test]
    fn threshold_is_capped_at_four_minutes() {
        assert_eq!(validate(600, 240), Ok(()));
        assert!(validate(600, 239).is_err());
    }

    #[test]
    fn tracks_of_thirty_seconds_or_less_never_count() {
        assert_eq!(validate(30, 30), Err(Rejection::TrackTooShort));
        assert_eq!(validate(20, 20), Err(Rejection::TrackTooShort));
        assert_eq!(validate(31, 15), Ok(()));
    }

    #[test]
    fn listened_time_cannot_exceed_the_duration_by_more_than_five_seconds() {
        assert_eq!(validate(200, 205), Ok(()));
        assert_eq!(validate(200, 206), Err(Rejection::ListenedExceedsDuration));
    }
}
