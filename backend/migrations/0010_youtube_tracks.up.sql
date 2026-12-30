ALTER TABLE tracks
    ADD COLUMN source TEXT NOT NULL DEFAULT 'catalog',
    ADD COLUMN external_id TEXT;

ALTER TABLE tracks
    ADD CONSTRAINT tracks_source_check CHECK (source IN ('catalog', 'youtube')),
    ADD CONSTRAINT tracks_youtube_external_id_check CHECK (
        (source = 'youtube' AND external_id ~ '^[A-Za-z0-9_-]{11}$')
        OR (source = 'catalog' AND external_id IS NULL)
    );

ALTER TABLE tracks DROP CONSTRAINT tracks_title_artist_album_key;

CREATE UNIQUE INDEX tracks_catalog_identity_idx
    ON tracks (title, artist, album)
    WHERE source = 'catalog';

CREATE UNIQUE INDEX tracks_external_identity_idx
    ON tracks (source, external_id)
    WHERE external_id IS NOT NULL;
