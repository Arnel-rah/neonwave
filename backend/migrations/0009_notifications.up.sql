CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    recipient_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    actor_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('follow')),
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (actor_id <> recipient_id)
);

CREATE INDEX notifications_recipient_idx
    ON notifications (recipient_id, created_at DESC, id DESC);

CREATE INDEX notifications_unread_idx
    ON notifications (recipient_id)
    WHERE read_at IS NULL;
