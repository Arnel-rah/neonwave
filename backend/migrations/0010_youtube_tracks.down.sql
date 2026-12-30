DROP INDEX IF EXISTS tracks_external_identity_idx;
DROP INDEX IF EXISTS tracks_catalog_identity_idx;

ALTER TABLE tracks DROP CONSTRAINT IF EXISTS tracks_youtube_external_id_check;
ALTER TABLE tracks DROP CONSTRAINT IF EXISTS tracks_source_check;

ALTER TABLE tracks
    ADD CONSTRAINT tracks_title_artist_album_key UNIQUE (title, artist, album);

ALTER TABLE tracks
    DROP COLUMN external_id,
    DROP COLUMN source;
