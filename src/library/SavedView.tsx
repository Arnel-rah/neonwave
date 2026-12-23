import { useMemo } from "react";
import { Download, Heart, Play } from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { downloadM3u, formatM3u } from "../library/m3u";
import { favoriteItemToTrack, trackKey } from "../library/trackMapping";
import type { FavoritesState } from "../library/useFavorites";
import { Cover } from "../profile/Cover";
import type { Track } from "../types/music";
import { formatDuration } from "../utils/player";

interface SavedViewProps {
  authStatus: AuthStatus;
  signedIn: boolean;
  onLogin: () => void;
  favorites: FavoritesState;
  currentTrack: Track;
  onPlayQueue: (tracks: Track[], startIndex?: number) => void;
}

export function SavedView({
  authStatus,
  signedIn,
  onLogin,
  favorites,
  currentTrack,
  onPlayQueue,
}: SavedViewProps) {
  const tracks = useMemo(() => favorites.items.map(favoriteItemToTrack), [favorites.items]);
  const currentKey = trackKey(currentTrack);

  function handleExport() {
    downloadM3u("favorites", formatM3u(tracks));
  }

  return (
    <main className="h-full min-w-0 flex-1 space-y-6 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-white">Saved</h1>
          {signedIn && favorites.items.length > 0 && (
            <span className="font-mono text-sm text-slate-400 tabular-nums">
              {favorites.items.length} {favorites.items.length === 1 ? "track" : "tracks"}
            </span>
          )}
        </div>

        {signedIn && favorites.items.length > 0 && (
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onPlayQueue(tracks, 0)}
              className="inline-flex cursor-pointer items-center gap-2 py-1 text-base font-semibold text-[#38bdf8] transition-colors hover:text-[#7dd3fc] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
            >
              <Play className="h-[18px] w-[18px] fill-current" />
              Play all
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex cursor-pointer items-center gap-2 py-1 text-base font-medium text-slate-200 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
            >
              <Download className="h-[18px] w-[18px]" />
              Export M3U
            </button>
          </div>
        )}
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="space-y-3 py-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-14 animate-pulse border-b border-white/[0.05]" />
          ))}
        </div>
      ) : !signedIn ? (
        <div className="space-y-4 py-6">
          <p className="text-base text-slate-300">
            Sign in to keep your favorites and export them as M3U.
          </p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in with GitHub
          </Button>
        </div>
      ) : (
        <>
          {favorites.error && (
            <p role="alert" className="border-l-2 border-rose-400 pl-3.5 text-sm text-rose-300">
              {favorites.error}
            </p>
          )}

          {favorites.loading && favorites.items.length === 0 ? (
            <div aria-hidden="true" className="space-y-3 py-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-14 animate-pulse border-b border-white/[0.05]" />
              ))}
            </div>
          ) : favorites.items.length === 0 ? (
            <div className="space-y-2 py-12 text-center">
              <Heart className="mx-auto h-6 w-6 text-[#e879f9]/80" />
              <p className="text-base font-medium text-slate-100">No saved tracks yet</p>
              <p className="text-sm text-slate-400">
                Click the heart in the player to build your favorites list.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {favorites.items.map((item, index) => {
                const track = tracks[index];
                const isPending = favorites.isPending(track);
                const isCurrent = trackKey(item) === currentKey;

                return (
                  <li
                    key={item.track_id}
                    className={`flex items-center gap-3 transition-colors ${
                      isCurrent ? "bg-[#38bdf8]/[0.06]" : "hover:bg-white/[0.03]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 px-2 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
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
                        className="h-12 w-12 shrink-0 rounded-md"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-base font-semibold ${
                            isCurrent ? "text-[#38bdf8]" : "text-slate-100"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-slate-400">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-sm text-slate-400 tabular-nums">
                        {formatDuration(item.duration_s)}
                      </span>
                    </button>

                    <IconButton
                      aria-label={`Remove ${item.title} from favorites`}
                      title="Remove from favorites"
                      disabled={isPending}
                      className="mr-1 rounded-full p-2.5 text-[#e879f9] transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
                      onClick={() => void favorites.remove(item)}
                    >
                      <Heart className="h-5 w-5 fill-current" />
                    </IconButton>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
