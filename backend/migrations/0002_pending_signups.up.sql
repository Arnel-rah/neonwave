CREATE TABLE pending_signups (
    id UUID PRIMARY KEY,
    github_id BIGINT NOT NULL,
    display_name TEXT,
    avatar_url TEXT,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX pending_signups_expires_idx ON pending_signups (expires_at);