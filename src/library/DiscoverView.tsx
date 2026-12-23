import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Compass,
  Globe,
  ListMusic,
  Play,
  RefreshCw,
  Search,
  Share2,
  Users,
  X,
} from "lucide-react";

import { Button } from "../components/ui/Button";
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
        className={`${className} shrink-0 rounded-full object-cover ring-1 ring-white/10`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-[#26223b] font-mono text-[10px] font-bold text-[#e879f9] uppercase ring-1 ring-white/10`}
    >
      {username.slice(0, 1)}
    </span>
  );
}

function TrackTile({ track, onPlay }: { track: Track; onPlay: () => void }) {
  return (
    <button
      type="button"
      onClick={onPlay}
      className="group flex w-full cursor-pointer flex-col gap-2.5 rounded-2xl bg-[#181526]/80 p-2.5 text-left ring-1 ring-white/[0.06] transition-colors duration-200 hover:bg-[#1f1a30] hover:ring-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#12101c]">
        <Cover url={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
        <span
          aria-hidden="true"
          className="absolute right-2.5 bottom-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#12101c]/80 text-[#38bdf8] opacity-0 shadow-[0_8px_20px_-4px_rgba(0,0,0,0.75)] ring-1 ring-[#38bdf8]/45 backdrop-blur-md transition-all duration-200 group-hover:scale-105 group-hover:bg-[#38bdf8] group-hover:text-[#0c0a14] group-hover:opacity-100 group-hover:ring-transparent group-focus-visible:opacity-100"
        >
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        </span>
      </div>

      <div className="min-w-0 px-0.5 pb-0.5">
        <p className="truncate text-sm font-semibold text-slate-100 transition-colors group-hover:text-white">
          {track.title}
        </p>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-400">
          <span className="truncate">{track.artist}</span>
          <span className="shrink-0 font-mono text-[10px] text-slate-500 tabular-nums">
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
    <main className="h-full min-w-0 flex-1 space-y-5 overflow-y-auto px-7 py-6 font-sans">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-[#38bdf8]"
      >
        <ArrowLeft className="h-4 w-4" />
        All playlists
      </button>

      {loading && !data && (
        <div aria-hidden="true" className="h-40 animate-pulse rounded-2xl bg-[#1c192b]" />
      )}

      {error && !data && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 ring-1 ring-rose-400/20"
        >
          {describeError(error)}
        </p>
      )}

      {data && (
        <>
          <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#231d38] via-[#191627] to-[#13111e] p-5 ring-1 ring-white/[0.08]">
            <div className="flex flex-wrap items-end gap-5">
              <Cover
                url={data.cover_url}
                alt={data.name}
                className="h-28 w-28 rounded-2xl shadow-xl ring-1 ring-white/10"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-[#38bdf8] uppercase">
                  <Globe className="h-3 w-3" />
                  Public playlist
                </p>
                <h1 className="truncate text-2xl font-bold tracking-tight text-white">
                  {data.name}
                </h1>
                <p className="line-clamp-2 text-sm text-slate-300/85">
                  {data.description || "No description"}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-400">
                  <a
                    href={`/u/${data.owner.username}`}
                    className="inline-flex items-center gap-1.5 font-medium text-slate-200 hover:text-[#38bdf8]"
                  >
                    <OwnerAvatar username={data.owner.username} avatarUrl={data.owner.avatar_url} />
                    <span>{data.owner.display_name ?? data.owner.username}</span>
                  </a>
                  <span className="font-mono text-[11px] text-slate-500">
                    {data.track_count} {data.track_count === 1 ? "track" : "tracks"} ·{" "}
                    {formatDateTime(data.updated_at)}
                  </span>
                </div>
              </div>
            </div>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={tracks.length === 0}
              onClick={() => onPlayQueue(tracks, 0)}
            >
              <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
              Play all
            </Button>
            <Button variant="surface" size="sm" onClick={() => void handleShare()}>
              <Share2 className="mr-1.5 h-3.5 w-3.5" />
              {copied ? "Link copied" : "Share"}
            </Button>
          </div>

          {tracks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-[#181526]/60 px-5 py-10 text-center">
              <ListMusic className="mx-auto h-6 w-6 text-[#38bdf8]/70" />
              <p className="mt-2.5 text-sm font-medium text-slate-200">This playlist is empty</p>
            </div>
          ) : (
            <ol className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl bg-[#181526]/70 ring-1 ring-white/[0.06]">
              {data.tracks.map((item, index) => {
                const isCurrent = trackKey(item) === currentKey;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className={`flex w-full min-w-0 cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60 ${
                        isCurrent ? "bg-[#38bdf8]/10" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <span
                        className={`w-6 shrink-0 text-center font-mono text-xs tabular-nums ${
                          isCurrent ? "font-semibold text-[#38bdf8]" : "text-slate-500"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover
                        url={item.cover_url}
                        alt={item.title}
                        className="h-10 w-10 rounded-lg"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-semibold ${
                            isCurrent ? "text-[#38bdf8]" : "text-slate-100"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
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
  const { data: jamendoTrendsData } = useJamendoTrends({ limit: 6 });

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

  const trimmedQuery = jamendoSearch.trim();
  const visibleJamendoTracks = showAllJamendo
    ? jamendoTracks
    : jamendoTracks.slice(0, JAMENDO_INITIAL_LIMIT);
  const allPlaylists = data?.items ?? [];
  const visiblePlaylists = showAllPlaylists
    ? allPlaylists
    : allPlaylists.slice(0, PLAYLISTS_INITIAL_LIMIT);

  return (
    <main className="h-full min-w-0 flex-1 space-y-7 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[#38bdf8]" />
            <h1 className="text-2xl font-bold tracking-tight text-white">Discover</h1>
          </div>
          <p className="text-xs text-slate-400">
            {hasLocalLibrary
              ? "Trends, Jamendo catalog & community playlists alongside your local library."
              : "Trends, Jamendo catalog & community playlists."}
          </p>
        </div>
        <Button variant="surface" size="sm" onClick={() => setRefreshToken((value) => value + 1)}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Refresh
        </Button>
      </header>

      <TrendsPanel refreshToken={refreshToken} />

      <section aria-labelledby="jamendo-catalog-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="jamendo-catalog-heading" className="text-lg font-bold tracking-tight text-white">
            Jamendo catalog
          </h2>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              autoComplete="off"
              value={jamendoSearch}
              onChange={(e) => {
                setJamendoSearch(e.target.value);
                setShowAllJamendo(false);
              }}
              className="w-full rounded-full border border-white/10 bg-[#181526] py-1.5 pr-8 pl-8 text-xs text-slate-100 placeholder-slate-500 focus:border-[#38bdf8]/50 focus:outline-none"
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
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {jamendoTracksError && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 ring-1 ring-rose-400/20"
          >
            {jamendoTracksError.message}
          </p>
        )}

        {trimmedQuery ? (
          jamendoTracksLoading && !jamendoTracksData ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="aspect-[4/5] animate-pulse rounded-2xl bg-[#181526]" />
              ))}
            </div>
          ) : jamendoTracks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-[#181526]/60 px-5 py-8 text-center">
              <ListMusic className="mx-auto h-5 w-5 text-[#38bdf8]/70" />
              <p className="mt-2 text-sm font-medium text-slate-200">No Jamendo tracks found</p>
            </div>
          ) : (
            <div className="space-y-3">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {visibleJamendoTracks.map((track) => (
                  <li key={track.id}>
                    <TrackTile track={track} onPlay={() => onPlayQueue([track], 0)} />
                  </li>
                ))}
              </ul>
              {jamendoTracks.length > JAMENDO_INITIAL_LIMIT && (
                <button
                  type="button"
                  onClick={() => setShowAllJamendo((prev) => !prev)}
                  className="cursor-pointer font-mono text-xs text-[#38bdf8] transition-colors hover:text-[#7dd3fc]"
                >
                  {showAllJamendo
                    ? "Show less"
                    : `Show more (${jamendoTracks.length - JAMENDO_INITIAL_LIMIT} more)`}
                </button>
              )}
            </div>
          )
        ) : (
          jamendoTrends.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {jamendoTrends.map((track) => (
                <li key={track.id}>
                  <TrackTile track={track} onPlay={() => onPlayQueue([track], 0)} />
                </li>
              ))}
            </ul>
          )
        )}
      </section>

      <section aria-labelledby="community-playlists-heading" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="community-playlists-heading"
            className="text-lg font-bold tracking-tight text-white"
          >
            Community playlists
          </h2>
          {data && (
            <span className="font-mono text-[11px] text-slate-500">
              {visiblePlaylists.length}/{data.items.length} public
            </span>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 ring-1 ring-rose-400/20"
          >
            {describeError(error)}
          </p>
        )}

        {loading && !data ? (
          <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div key={index} className="h-28 animate-pulse rounded-2xl bg-[#181526]" />
            ))}
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-[#181526]/60 px-5 py-9 text-center">
            <Users className="mx-auto h-6 w-6 text-[#e879f9]/70" />
            <p className="mt-2.5 text-sm font-medium text-slate-200">No public playlists yet</p>
          </div>
        ) : data ? (
          <div className="space-y-3">
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visiblePlaylists.map((playlist) => (
                <li key={playlist.id}>
                  <button
                    type="button"
                    onClick={() => openPlaylist(playlist.id)}
                    className="group flex h-full w-full cursor-pointer flex-col gap-3 rounded-2xl bg-[#181526]/80 p-3.5 text-left ring-1 ring-white/[0.06] transition-colors duration-200 hover:bg-[#1f1a30] hover:ring-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
                  >
                    <div className="flex items-center gap-3">
                      <Cover
                        url={playlist.cover_url}
                        alt={playlist.name}
                        className="h-14 w-14 shrink-0 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-100 group-hover:text-white">
                          {playlist.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {playlist.description || "No description"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-xs text-slate-400">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <OwnerAvatar
                          username={playlist.owner_username}
                          avatarUrl={playlist.owner_avatar_url}
                          className="h-4 w-4"
                        />
                        <span className="truncate">@{playlist.owner_username}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-500 tabular-nums">
                        <ListMusic className="h-3 w-3" />
                        {playlist.track_count}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
            {allPlaylists.length > PLAYLISTS_INITIAL_LIMIT && (
              <button
                type="button"
                onClick={() => setShowAllPlaylists((prev) => !prev)}
                className="cursor-pointer font-mono text-xs text-[#38bdf8] transition-colors hover:text-[#7dd3fc]"
              >
                {showAllPlaylists
                  ? "Show less"
                  : `Show more (${allPlaylists.length - PLAYLISTS_INITIAL_LIMIT} more)`}
              </button>
            )}
          </div>
        ) : null}
      </section>
    </main>
  );
}
