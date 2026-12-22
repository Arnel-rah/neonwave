CREATE TABLE jamendo_cache (
    cache_key TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX jamendo_cache_expires_idx ON jamendo_cache (expires_at);
