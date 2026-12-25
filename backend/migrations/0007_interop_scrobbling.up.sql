ALTER TABLE users
    ADD COLUMN imports_private BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE scrobbles
    ADD COLUMN source TEXT NOT NULL DEFAULT 'app',
    ADD COLUMN external_id TEXT,
    ADD COLUMN is_private BOOLEAN NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT scrobbles_source_check CHECK (source IN ('app', 'listenbrainz', 'lastfm'));

CREATE UNIQUE INDEX scrobbles_user_external_idx
    ON scrobbles (user_id, external_id)
    WHERE external_id IS NOT NULL;

CREATE INDEX scrobbles_public_recent_idx
    ON scrobbles (user_id, played_at DESC, id DESC)
    WHERE NOT is_private;

CREATE INDEX tracks_artist_title_lookup_idx ON tracks (lower(artist), lower(title));

ALTER TABLE now_playing
    ADD COLUMN is_private BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN source TEXT NOT NULL DEFAULT 'app',
    ADD CONSTRAINT now_playing_source_check CHECK (source IN ('app', 'listenbrainz'));

CREATE TABLE listenbrainz_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    token_prefix TEXT NOT NULL,
    token_hash BYTEA NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_used_at TIMESTAMPTZ
);

CREATE INDEX listenbrainz_tokens_user_idx ON listenbrainz_tokens (user_id, id DESC);

CREATE TABLE lastfm_connections (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    lastfm_username TEXT NOT NULL CHECK (char_length(lastfm_username) BETWEEN 1 AND 100),
    newest_played_at TIMESTAMPTZ,
    oldest_played_at TIMESTAMPTZ,
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
