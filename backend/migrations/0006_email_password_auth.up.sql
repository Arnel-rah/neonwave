ALTER TABLE users ALTER COLUMN github_id DROP NOT NULL;

ALTER TABLE users
    ADD COLUMN email TEXT,
    ADD COLUMN password_hash TEXT;

ALTER TABLE users
    ADD CONSTRAINT users_email_key UNIQUE (email),
    ADD CONSTRAINT users_email_normalized CHECK (
        email IS NULL OR (email = lower(email) AND length(email) BETWEEN 3 AND 254)
    ),
    ADD CONSTRAINT users_email_password_pair CHECK ((email IS NULL) = (password_hash IS NULL));
