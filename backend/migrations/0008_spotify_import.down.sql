DELETE FROM scrobbles WHERE source = 'spotify';

ALTER TABLE scrobbles
    DROP CONSTRAINT scrobbles_source_check,
    ADD CONSTRAINT scrobbles_source_check
        CHECK (source IN ('app', 'listenbrainz', 'lastfm'));
