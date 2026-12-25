DROP TABLE lastfm_connections;
DROP TABLE listenbrainz_tokens;
ALTER TABLE now_playing
    DROP CONSTRAINT now_playing_source_check,
    DROP COLUMN source,
    DROP COLUMN is_private;
DROP INDEX tracks_artist_title_lookup_idx;
DROP INDEX scrobbles_public_recent_idx;
DROP INDEX scrobbles_user_external_idx;
ALTER TABLE scrobbles
    DROP CONSTRAINT scrobbles_source_check,
    DROP COLUMN is_private,
    DROP COLUMN external_id,
    DROP COLUMN source;
ALTER TABLE users DROP COLUMN imports_private;
