CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    github_id BIGINT NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_-]{3,30}$'),
    display_name TEXT,
    avatar_url TEXT,
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tracks (
    id BIGSERIAL PRIMARY KEY,
    track_number TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    artist TEXT NOT NULL CHECK (char_length(artist) BETWEEN 1 AND 200),
    subtitle TEXT,
    album TEXT NOT NULL DEFAULT '',
    year SMALLINT,
    duration_s INTEGER NOT NULL CHECK (duration_s > 0),
    cover_url TEXT,
    audio_url TEXT,
    UNIQUE (title, artist, album)
);

CREATE TABLE scrobbles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    track_id BIGINT NOT NULL REFERENCES tracks (id),
    played_at TIMESTAMPTZ NOT NULL,
    listened_s INTEGER NOT NULL CHECK (listened_s > 0),
    UNIQUE (user_id, track_id, played_at)
);

CREATE INDEX scrobbles_user_time_idx ON scrobbles (user_id, played_at DESC);
CREATE INDEX scrobbles_user_track_idx ON scrobbles (user_id, track_id);

CREATE TABLE now_playing (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    track_id BIGINT NOT NULL REFERENCES tracks (id),
    started_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX now_playing_expires_idx ON now_playing (expires_at);

CREATE TABLE follows (
    follower_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    followed_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (follower_id, followed_id),
    CHECK (follower_id <> followed_id)
);

CREATE INDEX follows_followed_idx ON follows (followed_id);
