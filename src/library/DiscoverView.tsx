import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Compass, Globe, ListMusic, Play, RefreshCw, Share2, Users } from "lucide-react";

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
        className={`${className} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-[#26223b] font-mono text-[10px] font-bold text-[#e879f9] uppercase`}
    >
      {username.slice(0, 1)}
    </span>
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
        <div aria-hidden="true" className="h-44 animate-pulse rounded-2xl bg-[#1c192b]" />
      )}

      {error && !data && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
        >
          {describeError(error)}
        </p>
      )}

      {data && (
        <>
          <header className="relative overflow-hidden rounded-2xl bg-[#1c192b]/85 p-5 shadow-[0_20px_44px_-16px_rgba(7,6,14,0.92),inset_0_1px_rgba(255,255,255,0.06)]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-[#38bdf8]/65 via-[#e879f9]/65 to-transparent"
            />
            <div className="flex flex-wrap items-center gap-5">
              <Cover url={data.cover_url} alt={data.name} className="h-28 w-28 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <h1 className="truncate text-2xl font-bold tracking-tight text-slate-100">
                  {data.name}
                </h1>
                <p className="text-sm leading-relaxed text-slate-400">
                  {data.description || "No description"}
                </p>
                <a
                  href={`/u/${data.owner.username}`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#12101c]/80 py-1 pr-3 pl-1 text-xs font-medium text-slate-300 transition-colors hover:text-[#38bdf8]"
                >
                  <OwnerAvatar username={data.owner.username} avatarUrl={data.owner.avatar_url} />
                  <span>
                    {data.owner.display_name ?? data.owner.username}
                    <span className="text-slate-500"> · @{data.owner.username}</span>
                  </span>
                </a>
                <p className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-500">
                  <Globe className="h-3 w-3 text-[#38bdf8]/80" />
                  <span>
                    {data.track_count} {data.track_count === 1 ? "track" : "tracks"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Updated {formatDateTime(data.updated_at)}</span>
                </p>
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
              {copied ? "Link copied" : "Share playlist"}
            </Button>
          </div>

          {tracks.length === 0 ? (
            <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-10 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
              <ListMusic className="mx-auto h-6 w-6 text-[#38bdf8]/70" />
              <p className="mt-3 text-sm font-medium text-slate-200">This playlist is empty</p>
            </div>
          ) : (
            <ol className="space-y-1">
              {data.tracks.map((item, index) => {
                const isCurrent = trackKey(item) === currentKey;
                return (
                  <li
                    key={item.id}
                    className={`rounded-xl transition-colors ${
                      isCurrent
                        ? "bg-[#1c192b]/90 shadow-[inset_2px_0_0_#38bdf8]"
                        : "hover:bg-[#1c192b]/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className="flex w-full min-w-0 cursor-pointer items-center gap-3 px-2 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
                    >
                      <span className="w-6 shrink-0 text-center font-mono text-xs text-slate-500 tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover url={item.cover_url} alt={item.title} className="h-11 w-11" />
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
  } = useJamendoTracks({ q: jamendoSearch || undefined, limit: 20 });
  const { data: jamendoTrendsData } = useJamendoTrends({ limit: 6 });

  const jamendoTracks = useMemo(
    () => mapJamendoTracks(jamendoTracksData?.results),
    [jamendoTracksData],
  );
  const jamendoTrends = useMemo(
    () => mapJamendoTracks(jamendoTrendsData?.results),
    [jamendoTrendsData],
  );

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

  return (
    <main className="h-full min-w-0 flex-1 space-y-6 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-[#38bdf8]" />
          <h1 className="text-[22px] font-bold text-slate-100">Discover</h1>
          <span className="font-mono text-[11px] tracking-[0.2em] text-[#38bdf8]/80 uppercase">
            // TRENDS &amp; PLAYLISTS
          </span>
        </div>
        <Button variant="surface" size="sm" onClick={() => setRefreshToken((value) => value + 1)}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Refresh
        </Button>
      </header>

      <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
        See what public profiles are playing across Auralus, then explore community playlists that
        Auralus matches with your local library.
      </p>

      <TrendsPanel refreshToken={refreshToken} />

      <section aria-labelledby="jamendo-catalog-heading" className="space-y-4">
        <div>
          <h2
            id="jamendo-catalog-heading"
            className="text-xl font-bold tracking-tight text-slate-100"
          >
            Catalogue Jamendo
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {hasLocalLibrary
              ? "Découvrez aussi le catalogue Jamendo."
              : "Aucune bibliothèque locale importée. Découvrez le catalogue Jamendo ci-dessous."}
          </p>
        </div>

        <div className="flex gap-2">
          <input
            autoComplete="off"
            value={jamendoSearch}
            onChange={(e) => setJamendoSearch(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#1c192b]/75 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#38bdf8]"
            placeholder="Rechercher sur Jamendo…"
          />
          <Button variant="surface" size="sm" onClick={() => setJamendoSearch(jamendoSearch)}>
            Rechercher
          </Button>
        </div>

        {jamendoTracksError && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {jamendoTracksError.message}
          </p>
        )}

        {jamendoTrends.length > 0 ? (
          <>
            <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">
              Tendances Jamendo
            </h3>
            <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {jamendoTrends.map((track) => (
                <li key={track.id} className="flex">
                  <button
                    type="button"
                    onClick={() => onPlayQueue([track], 0)}
                    className="group flex h-full w-full cursor-pointer flex-col gap-2 rounded-xl bg-[#1c192b]/75 p-3 text-left shadow-[inset_0_1px_rgba(255,255,255,0.04)] transition-all hover:bg-[#221e35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
                  >
                    <Cover
                      url={track.coverUrl}
                      alt={track.title}
                      className="h-14 w-14 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-100 transition-colors group-hover:text-white">
                        {track.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {track.artist}
                        {track.album ? ` · ${track.album}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500 tabular-nums">
                      {formatDuration(track.duration)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {jamendoSearch && (
          <>
            <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">
              Résultats Jamendo
            </h3>

            {jamendoTracksLoading && !jamendoTracksData ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <div key={index} className="h-40 animate-pulse rounded-xl bg-[#1c192b]" />
                ))}
              </div>
            ) : jamendoTracks.length === 0 ? (
              <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-10 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
                <ListMusic className="mx-auto h-6 w-6 text-[#38bdf8]/70" />
                <p className="mt-3 text-sm font-medium text-slate-200">Aucun résultat Jamendo</p>
              </div>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {jamendoTracks.map((track) => (
                  <li key={track.id} className="flex">
                    <button
                      type="button"
                      onClick={() => onPlayQueue([track], 0)}
                      className="group flex h-full w-full cursor-pointer flex-col gap-2 rounded-xl bg-[#1c192b]/75 p-3 text-left shadow-[inset_0_1px_rgba(255,255,255,0.04)] transition-all hover:bg-[#221e35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
                    >
                      <Cover
                        url={track.coverUrl}
                        alt={track.title}
                        className="h-14 w-14 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-100 transition-colors group-hover:text-white">
                          {track.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {track.artist}
                          {track.album ? ` · ${track.album}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-500 tabular-nums">
                        {formatDuration(track.duration)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="community-playlists-heading" className="space-y-3">
        <div>
          <h2
            id="community-playlists-heading"
            className="text-xl font-bold tracking-tight text-slate-100"
          >
            Community playlists
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Shared by public profiles and matched with your local library when you press play.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {describeError(error)}
          </p>
        )}

        {loading && !data ? (
          <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div key={index} className="h-32 animate-pulse rounded-2xl bg-[#1c192b]" />
            ))}
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-10 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
            <Users className="mx-auto h-6 w-6 text-[#e879f9]/70" />
            <p className="mt-3 text-sm font-medium text-slate-200">No public playlists yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Make a playlist public and it will show up here for everyone.
            </p>
          </div>
        ) : data ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((playlist) => (
              <li key={playlist.id} className="flex">
                <button
                  type="button"
                  onClick={() => openPlaylist(playlist.id)}
                  className="group flex h-full w-full cursor-pointer flex-col gap-3 rounded-2xl bg-[#1c192b]/75 p-4 text-left shadow-[inset_0_1px_rgba(255,255,255,0.04),0_10px_24px_-16px_rgba(7,6,14,0.9)] transition-all hover:-translate-y-px hover:bg-[#221e35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
                >
                  <div className="flex items-start gap-3.5">
                    <Cover
                      url={playlist.cover_url}
                      alt={playlist.name}
                      className="h-16 w-16 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-slate-100 transition-colors group-hover:text-white">
                        {playlist.name}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {playlist.description || "No description"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/5 pt-3 text-xs text-slate-400">
                    <span className="flex min-w-0 items-center gap-2">
                      <OwnerAvatar
                        username={playlist.owner_username}
                        avatarUrl={playlist.owner_avatar_url}
                      />
                      <span className="truncate">@{playlist.owner_username}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-500">
                      <ListMusic className="h-3 w-3" />
                      {playlist.track_count}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </main>
  );
}
