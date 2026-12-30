import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Globe,
  ListMusic,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Share2,
  Users,
  X,
} from "lucide-react";

import { LoadingSignal } from "../components/ui/LoadingSignal";
import { syncSharedPlaylistParam } from "../library/discoverLink";
import { mapJamendoTracks, useJamendoTracks, useJamendoTrends } from "../library/jamendo";
import { playlistTrackToTrack, tracksMatch } from "../library/trackMapping";
import { useYoutubeSearch, useYoutubeStatus } from "../library/youtube";
import { Cover } from "../profile/Cover";
import { describeError, formatDateTime } from "../profile/format";
import { useApi } from "../profile/useApi";
import type { PlaylistDetail, PublicPlaylist } from "../types/library";
import type { Track } from "../types/music";
import { formatDuration } from "../utils/player";
import { TrendsPanel } from "./TrendsPanel";

const JAMENDO_INITIAL_LIMIT = 6;
const PLAYLISTS_INITIAL_LIMIT = 5;

interface DiscoverViewProps {
  currentTrack: Track;
  onPlayQueue: (tracks: Track[], startIndex?: number) => void;
  initialPlaylistId: number | null;
  onInitialPlaylistConsumed: () => void;
  hasLocalLibrary?: boolean;
}

interface PublicPlaylistDetailProps {
  playlistId: number;
  onBack: () => void;
  currentTrack: Track;
  onPlayQueue: (tracks: Track[], startIndex?: number) => void;
}

function EmptyTrendsState() {
  return (
    <div
      role="status"
      aria-label="No public listens in this period"
      title="No public listens in this period"
      className="text-muted flex items-center justify-center py-6"
    >
      <Radio className="h-5 w-5" />
    </div>
  );
}

function OwnerAvatar({
  username,
  avatarUrl,
  className = "h-5 w-5",
}: {
  username: string;
  avatarUrl: string | null;
  className?: string;
}) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={username}
        className={`${className} shrink-0 rounded-full object-cover ring-1 ring-white/15`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} bg-subtle text-magenta flex shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold uppercase ring-1 ring-white/10`}
    >
      {username.slice(0, 1)}
    </span>
  );
}

function TrackTile({
  track,
  isPlaying,
  onPlay,
  compact = false,
}: {
  track: Track;
  isPlaying: boolean;
  onPlay: () => void;
  compact?: boolean;
}) {
  const StatusIcon = isPlaying ? Pause : Play;

  return (
    <button
      type="button"
      onClick={onPlay}
      className={`group focus-visible:ring-accent/50 flex cursor-pointer flex-col gap-2.5 text-left focus:outline-none focus-visible:ring-2 ${
        compact ? "w-40 shrink-0 snap-start" : "w-full"
      }`}
    >
      <div
        className={`bg-subtle relative aspect-square w-full overflow-hidden rounded-lg transition-all duration-200 ${
          isPlaying ? "shadow-[0_0_20px_rgba(0,240,255,0.2)]" : ""
        }`}
      >
        <Cover
          url={track.coverUrl}
          alt={track.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <StatusIcon
          aria-hidden="true"
          className={`absolute right-2.5 bottom-2.5 h-5 w-5 transition-opacity duration-150 ${
            isPlaying
              ? "fill-accent text-accent opacity-100 drop-shadow-[0_0_8px_rgba(0,240,255,0.9)]"
              : "fill-accent text-accent opacity-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] group-hover:opacity-100 group-focus-visible:opacity-100"
          }`}
        />
      </div>

      <div className="min-w-0">
        <p
          className={`font-display truncate text-xs font-bold tracking-[0.02em] uppercase transition-colors ${
            isPlaying ? "neon-cyan" : "text-ink group-hover:text-magenta"
          }`}
        >
          {track.title}
        </p>
        <div className="text-muted mt-0.5 flex items-center justify-between gap-2 font-mono text-xs">
          <span className="truncate">{track.artist}</span>
          <span className="shrink-0 tabular-nums">{formatDuration(track.duration)}</span>
        </div>
      </div>
    </button>
  );
}

function PublicPlaylistDetail({
  playlistId,
  onBack,
  currentTrack,
  onPlayQueue,
}: PublicPlaylistDetailProps) {
  const { data, error, loading } = useApi<PlaylistDetail>(`/playlists/${playlistId}`);
  const [copied, setCopied] = useState(false);
  const tracks = useMemo(() => (data ? data.tracks.map(playlistTrackToTrack) : []), [data]);

  async function handleShare() {
    const shareUrl = `${window.location.origin}/?playlist=${playlistId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="h-full min-w-0 flex-1 space-y-7 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <button
        type="button"
        onClick={onBack}
        className="text-muted hover:text-accent inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs tracking-[0.14em] uppercase transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        All playlists
      </button>

      {loading && !data && <LoadingSignal label="Loading playlist" className="py-2" />}

      {error && !data && (
        <p role="alert" className="text-danger font-mono text-[13px]">
          {describeError(error)}
        </p>
      )}

      {data && (
        <>
          <header className="flex flex-wrap items-end gap-6 pb-2">
            <Cover
              url={data.cover_url}
              alt={data.name}
              className="h-32 w-32 shrink-0 sm:h-36 sm:w-36"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="neon-magenta inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.2em] uppercase">
                <Globe className="h-3 w-3" />
                Public playlist
              </p>
              <h1 className="chromatic-text text-ink font-display truncate text-3xl font-black tracking-tight uppercase sm:text-4xl">
                {data.name}
              </h1>
              {data.description && (
                <p className="text-muted line-clamp-2 max-w-2xl font-mono text-xs leading-relaxed">
                  {data.description}
                </p>
              )}
              <div className="text-muted flex flex-wrap items-center gap-3 pt-1 font-mono text-xs">
                <a
                  href={`/u/${data.owner.username}`}
                  className="text-ink-2 hover:text-accent inline-flex items-center gap-2 font-bold"
                >
                  <OwnerAvatar username={data.owner.username} avatarUrl={data.owner.avatar_url} />
                  <span>{data.owner.display_name ?? data.owner.username}</span>
                </a>
                <span className="tabular-nums">
                  {data.track_count} {data.track_count === 1 ? "track" : "tracks"} ·{" "}
                  {formatDateTime(data.updated_at)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onPlayQueue(tracks, 0)}
                className="bg-accent-soft text-accent ring-accent/50 hover:ring-accent hover:text-ink inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 font-mono text-xs font-bold tracking-[0.1em] uppercase ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play all
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="text-ink-2 hover:text-magenta hover:ring-magenta/50 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 font-mono text-xs font-bold tracking-[0.1em] uppercase ring-1 ring-white/10 transition-colors"
              >
                <Share2 className="h-3.5 w-3.5" />
                {copied ? "Copied" : "Share"}
              </button>
            </div>
          </header>

          {tracks.length === 0 ? (
            <EmptyTrendsState />
          ) : (
            <ol className="divide-line-soft divide-y">
              {data.tracks.map((item, index) => {
                const isCurrent = tracksMatch(item, currentTrack);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className="group focus-visible:ring-accent/50 flex w-full min-w-0 cursor-pointer items-center gap-4 py-3 text-left transition-colors focus:outline-none focus-visible:ring-2"
                    >
                      <span
                        className={`w-6 shrink-0 text-center font-mono text-xs tabular-nums ${
                          isCurrent ? "text-accent font-bold" : "text-muted"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover
                        url={item.cover_url}
                        alt={item.title}
                        className="h-10 w-10 shrink-0 rounded-md"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`font-display block truncate text-sm font-bold tracking-[0.02em] uppercase transition-colors ${
                            isCurrent ? "neon-cyan" : "text-ink group-hover:text-magenta"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-muted block truncate font-mono text-xs">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="text-muted shrink-0 font-mono text-xs tabular-nums">
                        {formatDuration(item.duration_s)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </main>
  );
}

export function DiscoverView({
  currentTrack,
  onPlayQueue,
  initialPlaylistId,
  onInitialPlaylistConsumed,
}: DiscoverViewProps) {
  const [selectedId, setSelectedId] = useState<number | null>(initialPlaylistId);
  const [refreshToken, setRefreshToken] = useState(0);
  const [source, setSource] = useState<"jamendo" | "youtube">("jamendo");
  const [showAllJamendo, setShowAllJamendo] = useState(false);
  const [showAllPlaylists, setShowAllPlaylists] = useState(false);
  const consumedRef = useRef(false);
  const { data, error, loading } = useApi<{ items: PublicPlaylist[] }>(
    "/discover/playlists?limit=30",
    refreshToken,
  );
  const { enabled: youtubeEnabled } = useYoutubeStatus(refreshToken);
  const activeSource = youtubeEnabled ? source : "jamendo";
  const [jamendoSearch, setJamendoSearch] = useState("");
  const [youtubeSearch, setYoutubeSearch] = useState("");
  const {
    data: jamendoTracksData,
    error: jamendoTracksError,
    loading: jamendoTracksLoading,
  } = useJamendoTracks({ q: jamendoSearch.trim() || undefined, limit: 20 });
  const { data: jamendoTrendsData } = useJamendoTrends({ limit: 8 });
  const {
    tracks: youtubeTracks,
    error: youtubeTracksError,
    loading: youtubeTracksLoading,
  } = useYoutubeSearch(youtubeSearch, {
    limit: 20,
    enabled: youtubeEnabled && activeSource === "youtube",
    refreshToken,
  });

  const jamendoTracks = useMemo(() => mapJamendoTracks(jamendoTracksData), [jamendoTracksData]);
  const jamendoTrends = useMemo(() => mapJamendoTracks(jamendoTrendsData), [jamendoTrendsData]);

  useEffect(() => {
    if (initialPlaylistId !== null && !consumedRef.current) {
      consumedRef.current = true;
      onInitialPlaylistConsumed();
    }
  }, [initialPlaylistId, onInitialPlaylistConsumed]);

  function openPlaylist(playlistId: number) {
    setSelectedId(playlistId);
    syncSharedPlaylistParam(playlistId);
  }

  function closePlaylist() {
    setSelectedId(null);
    syncSharedPlaylistParam(null);
  }

  if (selectedId !== null) {
    return (
      <PublicPlaylistDetail
        playlistId={selectedId}
        onBack={closePlaylist}
        currentTrack={currentTrack}
        onPlayQueue={onPlayQueue}
      />
    );
  }

  const trimmedJamendoQuery = jamendoSearch.trim();
  const trimmedYoutubeQuery = youtubeSearch.trim();
  const activeSearch = activeSource === "youtube" ? youtubeSearch : jamendoSearch;
  const visibleJamendoTracks = showAllJamendo
    ? jamendoTracks
    : jamendoTracks.slice(0, JAMENDO_INITIAL_LIMIT);
  const allPlaylists = data?.items ?? [];
  const visiblePlaylists = showAllPlaylists
    ? allPlaylists
    : allPlaylists.slice(0, PLAYLISTS_INITIAL_LIMIT);

  function updateSearch(value: string) {
    if (activeSource === "youtube") {
      setYoutubeSearch(value);
    } else {
      setJamendoSearch(value);
      setShowAllJamendo(false);
    }
  }

  function clearSearch() {
    if (activeSource === "youtube") {
      setYoutubeSearch("");
    } else {
      setJamendoSearch("");
      setShowAllJamendo(false);
    }
  }

  return (
    <main className="h-full min-w-0 flex-1 space-y-9 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="chromatic-text text-ink font-display text-3xl font-black tracking-tight uppercase sm:text-4xl">
          Discover
        </h1>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          {youtubeEnabled && (
            <div
              role="group"
              aria-label="Track source"
              className="flex items-center gap-1 rounded-full border border-white/10 p-0.5"
            >
              <button
                type="button"
                aria-pressed={activeSource === "jamendo"}
                onClick={() => setSource("jamendo")}
                className={`cursor-pointer rounded-full px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.12em] uppercase transition-colors ${
                  activeSource === "jamendo"
                    ? "bg-accent-soft text-accent"
                    : "text-muted hover:text-ink"
                }`}
              >
                Jamendo
              </button>
              <button
                type="button"
                aria-pressed={activeSource === "youtube"}
                onClick={() => setSource("youtube")}
                className={`cursor-pointer rounded-full px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.12em] uppercase transition-colors ${
                  activeSource === "youtube"
                    ? "bg-magenta-soft text-magenta"
                    : "text-muted hover:text-ink"
                }`}
              >
                YouTube
              </button>
            </div>
          )}

          <div className="relative min-w-0 flex-1 sm:w-72">
            <Search className="text-accent pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
            <input
              autoComplete="off"
              value={activeSearch}
              onChange={(e) => updateSearch(e.target.value)}
              className="border-line text-ink placeholder-faint focus:border-accent w-full rounded-full border bg-transparent py-2 pr-9 pl-10 font-mono text-xs transition-colors outline-none"
              placeholder={
                activeSource === "youtube" ? "Search YouTube tracks…" : "Search Jamendo tracks…"
              }
            />
            {activeSearch && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label={`Clear ${activeSource === "youtube" ? "YouTube" : "Jamendo"} search`}
                className="text-muted hover:text-magenta absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setRefreshToken((value) => value + 1)}
            aria-label="Refresh Discover"
            title="Refresh"
            className="text-muted hover:text-accent inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <TrendsPanel refreshToken={refreshToken} />

      <section aria-labelledby="catalog-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="catalog-heading"
            className="neon-cyan font-display text-sm font-extrabold tracking-[0.16em] uppercase"
          >
            {activeSource === "youtube"
              ? trimmedYoutubeQuery
                ? "Search results"
                : "YouTube"
              : trimmedJamendoQuery
                ? "Search results"
                : "Jamendo"}
          </h2>

          {activeSource === "jamendo" &&
            trimmedJamendoQuery &&
            jamendoTracks.length > JAMENDO_INITIAL_LIMIT && (
              <button
                type="button"
                onClick={() => setShowAllJamendo((prev) => !prev)}
                className="text-accent hover:text-magenta cursor-pointer font-mono text-xs font-bold tracking-[0.12em] uppercase transition-colors"
              >
                {showAllJamendo ? "Show less" : `Show all (${jamendoTracks.length})`}
              </button>
            )}
        </div>

        {activeSource === "youtube" ? (
          <>
            {youtubeTracksError && (
              <p role="alert" className="text-danger font-mono text-[13px]">
                {youtubeTracksError.message}
              </p>
            )}

            {!trimmedYoutubeQuery ? (
              <div className="text-muted flex items-center justify-center gap-2 py-6 font-mono text-xs">
                <ListMusic className="h-5 w-5" />
                Search YouTube to add tracks to the queue.
              </div>
            ) : youtubeTracksLoading && youtubeTracks.length === 0 ? (
              <LoadingSignal label="Loading YouTube tracks" className="py-2" />
            ) : youtubeTracks.length === 0 ? (
              <div className="text-muted flex items-center justify-center py-6">
                <ListMusic className="h-5 w-5" />
              </div>
            ) : (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {youtubeTracks.map((track) => (
                  <li key={track.id}>
                    <TrackTile
                      track={track}
                      isPlaying={tracksMatch(track, currentTrack)}
                      onPlay={() => onPlayQueue([track], 0)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            {jamendoTracksError && (
              <p role="alert" className="text-danger font-mono text-[13px]">
                {jamendoTracksError.message}
              </p>
            )}

            {trimmedJamendoQuery ? (
              jamendoTracksLoading && !jamendoTracksData ? (
                <LoadingSignal label="Loading tracks" className="py-2" />
              ) : jamendoTracks.length === 0 ? (
                <div className="text-muted flex items-center justify-center py-6">
                  <ListMusic className="h-5 w-5" />
                </div>
              ) : (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  {visibleJamendoTracks.map((track) => (
                    <li key={track.id}>
                      <TrackTile
                        track={track}
                        isPlaying={tracksMatch(track, currentTrack)}
                        onPlay={() => onPlayQueue([track], 0)}
                      />
                    </li>
                  ))}
                </ul>
              )
            ) : (
              jamendoTrends.length > 0 && (
                <ul className="flex snap-x gap-4 overflow-x-auto pb-2">
                  {jamendoTrends.slice(0, JAMENDO_INITIAL_LIMIT).map((track) => (
                    <li key={track.id} className="shrink-0">
                      <TrackTile
                        track={track}
                        isPlaying={tracksMatch(track, currentTrack)}
                        compact
                        onPlay={() => onPlayQueue([track], 0)}
                      />
                    </li>
                  ))}
                </ul>
              )
            )}
          </>
        )}
      </section>

      <section aria-labelledby="community-playlists-heading" className="space-y-3 pb-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="community-playlists-heading"
            className="neon-cyan font-display text-sm font-extrabold tracking-[0.16em] uppercase"
          >
            Community playlists
          </h2>

          {allPlaylists.length > PLAYLISTS_INITIAL_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllPlaylists((prev) => !prev)}
              className="text-accent hover:text-magenta cursor-pointer font-mono text-xs font-bold tracking-[0.12em] uppercase transition-colors"
            >
              {showAllPlaylists ? "Show less" : `Show all (${allPlaylists.length})`}
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="text-danger font-mono text-[13px]">
            {describeError(error)}
          </p>
        )}

        {loading && !data ? (
          <LoadingSignal label="Loading playlists" className="py-2" />
        ) : allPlaylists.length === 0 ? (
          <div className="text-muted flex items-center justify-center py-8">
            <Users className="h-5 w-5" />
          </div>
        ) : (
          <ul className="divide-line-soft divide-y">
            {visiblePlaylists.map((playlist) => (
              <li key={playlist.id}>
                <button
                  type="button"
                  onClick={() => openPlaylist(playlist.id)}
                  className="group focus-visible:ring-accent/50 flex w-full cursor-pointer items-center gap-4 py-3 text-left transition-colors focus:outline-none focus-visible:ring-2"
                >
                  <Cover
                    url={playlist.cover_url}
                    alt={playlist.name}
                    className="h-12 w-12 shrink-0 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-ink group-hover:text-magenta font-display truncate text-xs font-bold tracking-[0.04em] uppercase">
                      {playlist.name}
                    </p>
                    <p className="text-muted mt-0.5 flex items-center gap-2 truncate font-mono text-xs">
                      <OwnerAvatar
                        username={playlist.owner_username}
                        avatarUrl={playlist.owner_avatar_url}
                        className="h-4 w-4"
                      />
                      <span className="truncate">@{playlist.owner_username}</span>
                    </p>
                  </div>
                  <span className="text-muted shrink-0 font-mono text-xs tabular-nums">
                    {playlist.track_count} {playlist.track_count === 1 ? "track" : "tracks"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
