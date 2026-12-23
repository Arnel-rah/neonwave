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
      className="flex items-center justify-center py-6 text-slate-500"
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
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-mono text-[10px] font-semibold text-slate-200 uppercase`}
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
      className={`group flex cursor-pointer flex-col gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70 ${
        compact ? "w-44 shrink-0 snap-start" : "w-full"
      }`}
    >
      <div
        className={`relative aspect-square w-full overflow-hidden rounded-xl bg-[#161324] ring-1 transition-colors ${
          isPlaying ? "ring-[#38bdf8]/60" : "ring-white/[0.07] group-hover:ring-white/20"
        }`}
      >
        <Cover url={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
        <StatusIcon
          aria-hidden="true"
          className={`absolute right-3 bottom-3 h-5 w-5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] transition-opacity duration-150 ${
            isPlaying
              ? "fill-[#38bdf8] text-[#38bdf8] opacity-100"
              : "fill-white text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
          }`}
        />
      </div>

      <div className="min-w-0 px-0.5">
        <p
          className={`truncate text-[15px] font-semibold transition-colors ${
            isPlaying ? "text-[#38bdf8]" : "text-slate-100 group-hover:text-white"
          }`}
        >
          {track.title}
        </p>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-400">
          <span className="truncate">{track.artist}</span>
          <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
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
    <main className="h-full min-w-0 flex-1 space-y-7 overflow-y-auto px-7 py-6 font-sans">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        All playlists
      </button>

      {loading && !data && (
        <div aria-hidden="true" className="h-36 animate-pulse border-b border-white/[0.06]" />
      )}

      {error && !data && (
        <p role="alert" className="border-l-2 border-rose-400 pl-3.5 text-sm text-rose-300">
          {describeError(error)}
        </p>
      )}

      {data && (
        <>
          <header className="flex flex-wrap items-end gap-6 border-b border-white/[0.08] pb-7">
            <Cover
              url={data.cover_url}
              alt={data.name}
              className="h-36 w-36 shrink-0 rounded-2xl shadow-[0_18px_40px_-16px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-widest text-[#38bdf8] uppercase">
                <Globe className="h-3 w-3" />
                Public playlist
              </p>
              <h1 className="truncate text-4xl font-bold tracking-tight text-white">{data.name}</h1>
              <p className="line-clamp-2 max-w-2xl text-sm text-slate-400">
                {data.description || "No description"}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-400">
                <a
                  href={`/u/${data.owner.username}`}
                  className="inline-flex items-center gap-2 font-medium text-slate-200 hover:text-[#38bdf8]"
                >
                  <OwnerAvatar username={data.owner.username} avatarUrl={data.owner.avatar_url} />
                  <span>{data.owner.display_name ?? data.owner.username}</span>
                </a>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {data.track_count} {data.track_count === 1 ? "track" : "tracks"} ·{" "}
                  {formatDateTime(data.updated_at)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-5">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onPlayQueue(tracks, 0)}
                className="inline-flex cursor-pointer items-center gap-2 py-1 text-base font-semibold text-[#38bdf8] transition-colors hover:text-[#7dd3fc] disabled:opacity-40"
              >
                <Play className="h-[18px] w-[18px] fill-current" />
                Play all
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex cursor-pointer items-center gap-2 py-1 text-base font-medium text-slate-300 transition-colors hover:text-white"
              >
                <Share2 className="h-[18px] w-[18px]" />
                {copied ? "Copied" : "Share"}
              </button>
            </div>
          </header>

          {tracks.length === 0 ? (
            <EmptyTrendsState />
          ) : (
            <ol className="divide-y divide-white/[0.06]">
              {data.tracks.map((item, index) => {
                const isCurrent = trackKey(item) === currentKey;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className={`flex w-full min-w-0 cursor-pointer items-center gap-4 px-2 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60 ${
                        isCurrent ? "bg-[#38bdf8]/[0.06]" : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <span
                        className={`w-6 shrink-0 text-center font-mono text-sm tabular-nums ${
                          isCurrent ? "font-semibold text-[#38bdf8]" : "text-slate-500"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover
                        url={item.cover_url}
                        alt={item.title}
                        className="h-11 w-11 shrink-0 rounded-md"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-base font-medium ${
                            isCurrent ? "text-[#38bdf8]" : "text-slate-100"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="block truncate text-sm text-slate-400">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-sm text-slate-500 tabular-nums">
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
    <main className="h-full min-w-0 flex-1 space-y-10 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-white">Discover</h1>
          <p className="text-sm text-slate-400">
            {hasLocalLibrary
              ? "Trends, Jamendo releases & community playlists."
              : "Listening charts, independent tracks & community playlists."}
          </p>
        </div>

        <div className="flex w-full items-center gap-3 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              autoComplete="off"
              value={jamendoSearch}
              onChange={(e) => {
                setJamendoSearch(e.target.value);
                setShowAllJamendo(false);
              }}
              className="w-full rounded-full bg-white/[0.06] py-2 pr-9 pl-10 text-sm text-slate-100 placeholder-slate-400 ring-1 ring-white/[0.08] transition-colors focus:bg-white/[0.09] focus:ring-[#38bdf8]/60 focus:outline-none"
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
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white"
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
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <TrendsPanel refreshToken={refreshToken} />

      <section aria-labelledby="jamendo-catalog-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2
              id="jamendo-catalog-heading"
              className="text-2xl font-bold tracking-tight text-white"
            >
              {trimmedQuery ? "Search results" : "Jamendo catalog"}
            </h2>
            {!trimmedQuery && (
              <p className="mt-0.5 text-sm text-slate-400">
                Handpicked independent tracks ready to play.
              </p>
            )}
          </div>

          {trimmedQuery && jamendoTracks.length > JAMENDO_INITIAL_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllJamendo((prev) => !prev)}
              className="cursor-pointer text-sm font-medium text-[#38bdf8] transition-colors hover:text-[#7dd3fc]"
            >
              {showAllJamendo ? "Show less" : `Show all (${jamendoTracks.length})`}
            </button>
          )}
        </div>

        {jamendoTracksError && (
          <p role="alert" className="border-l-2 border-rose-400 pl-3.5 text-sm text-rose-300">
            {jamendoTracksError.message}
          </p>
        )}

        {trimmedQuery ? (
          jamendoTracksLoading && !jamendoTracksData ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <div
                  key={index}
                  className="aspect-square animate-pulse rounded-xl bg-white/[0.05]"
                />
              ))}
            </div>
          ) : jamendoTracks.length === 0 ? (
            <div className="flex items-center justify-center py-6 text-slate-500">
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
        <div className="flex items-baseline justify-between gap-3 border-b border-white/[0.08] pb-3">
          <h2
            id="community-playlists-heading"
            className="text-2xl font-bold tracking-tight text-white"
          >
            Community playlists
          </h2>

          {allPlaylists.length > PLAYLISTS_INITIAL_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllPlaylists((prev) => !prev)}
              className="cursor-pointer text-sm font-medium text-[#38bdf8] transition-colors hover:text-[#7dd3fc]"
            >
              {showAllPlaylists ? "Show less" : `Show all (${allPlaylists.length})`}
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="border-l-2 border-rose-400 pl-3.5 text-sm text-rose-300">
            {describeError(error)}
          </p>
        )}

        {loading && !data ? (
          <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-20 animate-pulse rounded-xl bg-white/[0.04]" />
            ))}
          </div>
        ) : allPlaylists.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-slate-500">
            <Users className="h-5 w-5" />
          </div>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {visiblePlaylists.map((playlist) => (
              <li key={playlist.id}>
                <button
                  type="button"
                  onClick={() => openPlaylist(playlist.id)}
                  className="group flex w-full cursor-pointer items-center gap-4 rounded-xl p-2.5 text-left transition-colors hover:bg-white/[0.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
                >
                  <Cover
                    url={playlist.cover_url}
                    alt={playlist.name}
                    className="h-16 w-16 shrink-0 rounded-lg shadow-md ring-1 ring-white/[0.07]"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-base font-semibold text-slate-100 group-hover:text-white">
                      {playlist.name}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {playlist.description || "No description"}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <OwnerAvatar
                          username={playlist.owner_username}
                          avatarUrl={playlist.owner_avatar_url}
                          className="h-4 w-4"
                        />
                        <span className="truncate">@{playlist.owner_username}</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">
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
