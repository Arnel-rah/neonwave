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

import { syncSharedPlaylistParam } from "../library/discoverLink";
import { mapJamendoTracks, useJamendoTracks, useJamendoTrends } from "../library/jamendo";
import { playlistTrackToTrack, trackKey } from "../library/trackMapping";
import { Cover } from "../profile/Cover";
import { describeError, formatDateTime } from "../profile/format";
import { useApi } from "../profile/useApi";
import type { PlaylistDetail, PublicPlaylist } from "../types/library";
import type { Track } from "../types/music";
import { formatDuration } from "../utils/player";
import { TrendsPanel } from "./TrendsPanel";

const JAMENDO_INITIAL_LIMIT = 8;
const PLAYLISTS_INITIAL_LIMIT = 6;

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
      className="border-line text-muted flex items-center justify-center border border-dashed py-6"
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
        className={`${className} border-magenta shrink-0 rounded-none border-2 object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} border-magenta bg-subtle text-magenta flex shrink-0 items-center justify-center rounded-none border font-mono text-[12px] font-bold uppercase`}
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
      className={`group focus-visible:ring-accent/50 flex cursor-pointer flex-col gap-2 text-left focus:outline-none focus-visible:ring-2 ${
        compact ? "w-44 shrink-0 snap-start" : "w-full"
      }`}
    >
      <div
        className={`bg-subtle relative aspect-square w-full overflow-hidden rounded-none border-2 transition-colors ${
          isPlaying
            ? "border-accent shadow-[0_0_22px_rgba(0,240,255,0.24)]"
            : "border-line group-hover:border-magenta"
        }`}
      >
        <Cover url={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
        <StatusIcon
          aria-hidden="true"
          className={`absolute right-3 bottom-3 h-6 w-6 transition-opacity duration-150 ${
            isPlaying
              ? "fill-accent text-accent opacity-100 drop-shadow-[0_0_8px_rgba(0,240,255,0.9)]"
              : "fill-accent text-accent opacity-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)] group-hover:opacity-100 group-focus-visible:opacity-100"
          }`}
        />
      </div>

      <div className="min-w-0 px-0.5">
        <p
          className={`font-display truncate text-xs font-bold tracking-[0.02em] uppercase transition-colors ${
            isPlaying ? "neon-cyan" : "text-ink group-hover:text-magenta"
          }`}
        >
          {track.title}
        </p>
        <div className="text-muted mt-1 flex items-center justify-between gap-2 font-mono text-[13px]">
          <span className="truncate">{track.artist}</span>
          <span className="text-muted shrink-0 text-[12px] tabular-nums">
            {formatDuration(track.duration)}
          </span>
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
  const currentKey = trackKey(currentTrack);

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
        className="text-muted hover:border-accent hover:text-accent inline-flex cursor-pointer items-center gap-1.5 border border-transparent px-2 py-1 font-mono text-[13px] tracking-[0.14em] uppercase transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        All playlists
      </button>

      {loading && !data && (
        <div aria-hidden="true" className="border-line bg-subtle/60 h-36 animate-pulse border-b" />
      )}

      {error && !data && (
        <p
          role="alert"
          className="border-danger bg-danger-soft text-danger rounded-none border px-4 py-3 font-mono text-xs"
        >
          {describeError(error)}
        </p>
      )}

      {data && (
        <>
          <header className="cyber-hero cyber-frame border-line flex flex-wrap items-end gap-6 overflow-hidden border p-6">
            <Cover
              url={data.cover_url}
              alt={data.name}
              className="border-accent h-36 w-36 shrink-0 rounded-none border-2 shadow-[8px_8px_0_0_rgba(255,43,214,0.3)]"
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="neon-magenta inline-flex items-center gap-1.5 font-mono text-[12px] font-bold tracking-[0.24em] uppercase">
                <Globe className="h-3 w-3" />
                Public playlist
              </p>
              <h1 className="chromatic-text text-ink font-display truncate text-3xl font-black tracking-tight uppercase sm:text-4xl">
                {data.name}
              </h1>
              <p className="text-muted line-clamp-2 max-w-2xl font-mono text-xs leading-relaxed">
                {data.description || "No description"}
              </p>
              <div className="text-muted flex flex-wrap items-center gap-3 pt-1 font-mono text-[13px]">
                <a
                  href={`/u/${data.owner.username}`}
                  className="text-ink-2 hover:text-accent inline-flex items-center gap-2 font-mono font-bold"
                >
                  <OwnerAvatar username={data.owner.username} avatarUrl={data.owner.avatar_url} />
                  <span>{data.owner.display_name ?? data.owner.username}</span>
                </a>
                <span className="text-muted text-[12px] tabular-nums">
                  {data.track_count} {data.track_count === 1 ? "track" : "tracks"} ·{" "}
                  {formatDateTime(data.updated_at)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onPlayQueue(tracks, 0)}
                className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent inline-flex cursor-pointer items-center gap-2 border px-4 py-2 font-mono text-sm font-bold tracking-[0.1em] uppercase shadow-[0_0_14px_rgba(0,240,255,0.12)] transition-colors hover:bg-[#0a3d50] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play all
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="border-line bg-page/60 text-ink-2 hover:border-magenta hover:text-magenta focus-visible:outline-accent inline-flex cursor-pointer items-center gap-2 border px-4 py-2 font-mono text-[13px] font-bold tracking-[0.14em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <Share2 className="h-3.5 w-3.5" />
                {copied ? "Copied" : "Share"}
              </button>
            </div>
          </header>

          {tracks.length === 0 ? (
            <EmptyTrendsState />
          ) : (
            <ol className="divide-line-soft border-line bg-page/55 divide-y border">
              {data.tracks.map((item, index) => {
                const isCurrent = trackKey(item) === currentKey;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className={`focus-visible:ring-accent/50 flex w-full min-w-0 cursor-pointer items-center gap-4 border-l-2 px-3 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 ${
                        isCurrent
                          ? "border-accent bg-accent-soft"
                          : "hover:bg-subtle border-transparent"
                      }`}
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
                        className="border-line h-11 w-11 shrink-0 rounded-none border"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`font-display block truncate text-sm font-bold tracking-[0.02em] uppercase ${
                            isCurrent ? "neon-cyan" : "text-ink"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-muted block truncate font-mono text-[13px]">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="text-muted shrink-0 font-mono text-[13px] tabular-nums">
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
  hasLocalLibrary = false,
}: DiscoverViewProps) {
  const [selectedId, setSelectedId] = useState<number | null>(initialPlaylistId);
  const [refreshToken, setRefreshToken] = useState(0);
  const [showAllJamendo, setShowAllJamendo] = useState(false);
  const [showAllPlaylists, setShowAllPlaylists] = useState(false);
  const consumedRef = useRef(false);
  const { data, error, loading } = useApi<{ items: PublicPlaylist[] }>(
    "/discover/playlists?limit=30",
    refreshToken,
  );
  const [jamendoSearch, setJamendoSearch] = useState("");
  const {
    data: jamendoTracksData,
    error: jamendoTracksError,
    loading: jamendoTracksLoading,
  } = useJamendoTracks({ q: jamendoSearch.trim() || undefined, limit: 20 });
  const { data: jamendoTrendsData } = useJamendoTrends({ limit: 8 });

  const jamendoTracks = useMemo(() => mapJamendoTracks(jamendoTracksData), [jamendoTracksData]);
  const jamendoTrends = useMemo(() => mapJamendoTracks(jamendoTrendsData), [jamendoTrendsData]);
  const currentKey = trackKey(currentTrack);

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

  const trimmedQuery = jamendoSearch.trim();
  const visibleJamendoTracks = showAllJamendo
    ? jamendoTracks
    : jamendoTracks.slice(0, JAMENDO_INITIAL_LIMIT);
  const allPlaylists = data?.items ?? [];
  const visiblePlaylists = showAllPlaylists
    ? allPlaylists
    : allPlaylists.slice(0, PLAYLISTS_INITIAL_LIMIT);

  return (
    <main className="h-full min-w-0 flex-1 space-y-10 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <header className="border-line flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-1.5">
          <p className="neon-magenta font-mono text-[12px] font-bold tracking-[0.28em] uppercase">
            // Signal finder
          </p>
          <h1 className="chromatic-text text-ink font-display text-3xl font-black tracking-tight uppercase sm:text-4xl">
            Discover
          </h1>
          <p className="text-muted font-mono text-xs">
            {hasLocalLibrary
              ? "Trends, Jamendo releases & community playlists."
              : "Listening charts, independent tracks & community playlists."}
          </p>
        </div>

        <div className="flex w-full items-center gap-3 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-72">
            <Search className="text-accent pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
            <input
              autoComplete="off"
              value={jamendoSearch}
              onChange={(e) => {
                setJamendoSearch(e.target.value);
                setShowAllJamendo(false);
              }}
              className="border-line bg-page/70 text-ink placeholder-faint focus:border-accent w-full rounded-none border py-2 pr-9 pl-10 font-mono text-xs transition-colors outline-none focus:shadow-[0_0_16px_rgba(0,240,255,0.14)]"
              placeholder="Search Jamendo tracks…"
            />
            {jamendoSearch && (
              <button
                type="button"
                onClick={() => {
                  setJamendoSearch("");
                  setShowAllJamendo(false);
                }}
                aria-label="Clear Jamendo search"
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
            className="border-line bg-page/70 text-muted hover:border-accent hover:text-accent inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-none border transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <TrendsPanel refreshToken={refreshToken} />

      <section aria-labelledby="jamendo-catalog-heading" className="space-y-4">
        <div className="border-line flex items-baseline justify-between gap-3 border-b pb-2">
          <div>
            <h2
              id="jamendo-catalog-heading"
              className="neon-cyan font-display text-lg font-extrabold tracking-[0.12em] uppercase"
            >
              {trimmedQuery ? "Search results" : "Jamendo catalog"}
            </h2>
            {!trimmedQuery && (
              <p className="text-muted mt-1 font-mono text-[13px]">
                Handpicked independent tracks ready to play.
              </p>
            )}
          </div>

          {trimmedQuery && jamendoTracks.length > JAMENDO_INITIAL_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllJamendo((prev) => !prev)}
              className="text-accent hover:text-magenta cursor-pointer font-mono text-[12px] font-bold tracking-[0.12em] uppercase transition-colors"
            >
              {showAllJamendo ? "Show less" : `Show all (${jamendoTracks.length})`}
            </button>
          )}
        </div>

        {jamendoTracksError && (
          <p
            role="alert"
            className="border-danger bg-danger-soft text-danger rounded-none border px-4 py-3 font-mono text-xs"
          >
            {jamendoTracksError.message}
          </p>
        )}

        {trimmedQuery ? (
          jamendoTracksLoading && !jamendoTracksData ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <div
                  key={index}
                  className="bg-subtle border-line aspect-square animate-pulse border"
                />
              ))}
            </div>
          ) : jamendoTracks.length === 0 ? (
            <div className="text-muted border-line flex items-center justify-center border border-dashed py-6">
              <ListMusic className="h-5 w-5" />
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {visibleJamendoTracks.map((track) => (
                <li key={track.id}>
                  <TrackTile
                    track={track}
                    isPlaying={trackKey(track) === currentKey}
                    onPlay={() => onPlayQueue([track], 0)}
                  />
                </li>
              ))}
            </ul>
          )
        ) : (
          jamendoTrends.length > 0 && (
            <ul className="flex snap-x gap-5 overflow-x-auto pb-2">
              {jamendoTrends.map((track) => (
                <li key={track.id} className="shrink-0">
                  <TrackTile
                    track={track}
                    isPlaying={trackKey(track) === currentKey}
                    compact
                    onPlay={() => onPlayQueue([track], 0)}
                  />
                </li>
              ))}
            </ul>
          )
        )}
      </section>

      <section aria-labelledby="community-playlists-heading" className="space-y-4">
        <div className="border-line flex items-baseline justify-between gap-3 border-b pb-2">
          <h2
            id="community-playlists-heading"
            className="neon-cyan font-display text-lg font-extrabold tracking-[0.12em] uppercase"
          >
            Community playlists
          </h2>

          {allPlaylists.length > PLAYLISTS_INITIAL_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllPlaylists((prev) => !prev)}
              className="text-accent hover:text-magenta cursor-pointer font-mono text-[12px] font-bold tracking-[0.12em] uppercase transition-colors"
            >
              {showAllPlaylists ? "Show less" : `Show all (${allPlaylists.length})`}
            </button>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="border-danger bg-danger-soft text-danger rounded-none border px-4 py-3 font-mono text-xs"
          >
            {describeError(error)}
          </p>
        )}

        {loading && !data ? (
          <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="bg-subtle border-line h-20 animate-pulse border" />
            ))}
          </div>
        ) : allPlaylists.length === 0 ? (
          <div className="text-muted border-line flex items-center justify-center border border-dashed py-8">
            <Users className="h-5 w-5" />
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {visiblePlaylists.map((playlist) => (
              <li key={playlist.id}>
                <button
                  type="button"
                  onClick={() => openPlaylist(playlist.id)}
                  className="group hover:border-magenta hover:bg-subtle focus-visible:ring-accent/50 border-line bg-page/50 flex w-full cursor-pointer items-center gap-3 border p-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2"
                >
                  <Cover
                    url={playlist.cover_url}
                    alt={playlist.name}
                    className="border-line h-16 w-16 shrink-0 rounded-none border"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-ink group-hover:text-magenta font-display truncate text-xs font-bold tracking-[0.04em] uppercase">
                      {playlist.name}
                    </p>
                    <p className="text-muted truncate font-mono text-[13px]">
                      {playlist.description || "No description"}
                    </p>
                    <div className="text-muted flex items-center gap-3 font-mono text-[12px]">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <OwnerAvatar
                          username={playlist.owner_username}
                          avatarUrl={playlist.owner_avatar_url}
                          className="h-4 w-4"
                        />
                        <span className="truncate">@{playlist.owner_username}</span>
                      </span>
                      <span className="text-[12px] tabular-nums">
                        {playlist.track_count} {playlist.track_count === 1 ? "track" : "tracks"}
                      </span>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
