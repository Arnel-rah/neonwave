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
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-[22px] font-bold text-slate-100">Saved</h1>
          <span className="font-mono text-[11px] tracking-[0.2em] text-[#e879f9]/80 uppercase">
            // FAVORITES
          </span>
        </div>
        {signedIn && favorites.items.length > 0 && (
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" onClick={() => onPlayQueue(tracks, 0)}>
              <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
              Play all
            </Button>
            <Button variant="surface" size="sm" onClick={handleExport}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export M3U
            </Button>
          </div>
        )}
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="h-24 animate-pulse rounded-2xl bg-[#1c192b]" />
      ) : !signedIn ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">
            Sign in to save tracks to your favorites and sync them across devices.
          </p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in with GitHub
          </Button>
        </div>
      ) : (
        <>
          {favorites.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
            >
              {favorites.error}
            </p>
          )}

          {favorites.loading && favorites.items.length === 0 ? (
            <div aria-hidden="true" className="space-y-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-15 animate-pulse rounded-xl bg-[#1c192b]" />
              ))}
            </div>
          ) : favorites.items.length === 0 ? (
            <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-10 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
              <Heart className="mx-auto h-6 w-6 text-[#e879f9]/70" />
              <p className="mt-3 text-sm font-medium text-slate-200">No saved tracks yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Tap the heart on the player to save a track here.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {favorites.items.map((item, index) => {
                const track = tracks[index];
                const isPending = favorites.isPending(track);
                const isCurrent = trackKey(item) === currentKey;

                return (
                  <li
                    key={item.track_id}
                    className={`group flex items-center gap-2 rounded-xl px-2 py-2 transition-colors ${
                      isCurrent
                        ? "bg-[#1c192b]/90 shadow-[inset_2px_0_0_#38bdf8]"
                        : "hover:bg-[#1c192b]/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
                    >
                      <span className="w-6 shrink-0 text-center font-mono text-xs text-slate-500 tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover url={item.cover_url} alt={item.title} className="h-10 w-10" />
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

                    <IconButton
                      aria-label={`Remove ${item.title} from favorites`}
                      title="Remove from favorites"
                      disabled={isPending}
                      className="p-2 text-[#e879f9] disabled:cursor-not-allowed disabled:opacity-40"
                      onClick={() => void favorites.remove(item)}
                    >
                      <Heart className="h-4 w-4 fill-current" />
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
