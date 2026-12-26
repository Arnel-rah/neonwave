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
    <main className="bg-page h-full min-w-0 flex-1 space-y-6 overflow-y-auto px-7 py-6 font-sans">
      <header className="border-line flex flex-wrap items-end justify-between gap-4 border-b pb-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-ink text-3xl font-bold tracking-tight">Saved</h1>
          {signedIn && favorites.items.length > 0 && (
            <span className="text-muted text-sm tabular-nums">
              {favorites.items.length} {favorites.items.length === 1 ? "track" : "tracks"}
            </span>
          )}
        </div>

        {signedIn && favorites.items.length > 0 && (
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onPlayQueue(tracks, 0)}
              className="text-accent hover:text-accent-hover focus-visible:ring-accent/50 inline-flex cursor-pointer items-center gap-2 py-1 text-base font-semibold transition-colors focus:outline-none focus-visible:ring-2"
            >
              <Play className="h-[18px] w-[18px] fill-current" />
              Play all
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="text-ink-2 hover:text-ink focus-visible:ring-accent/50 inline-flex cursor-pointer items-center gap-2 py-1 text-base font-medium transition-colors focus:outline-none focus-visible:ring-2"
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
            <div key={index} className="border-line-soft h-14 animate-pulse border-b" />
          ))}
        </div>
      ) : !signedIn ? (
        <div className="space-y-4 py-6">
          <p className="text-muted text-base">
            Sign in to keep your favorites and export them as M3U.
          </p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in
          </Button>
        </div>
      ) : (
        <>
          {favorites.error && (
            <p
              role="alert"
              className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-4 py-3 text-sm"
            >
              {favorites.error}
            </p>
          )}

          {favorites.loading && favorites.items.length === 0 ? (
            <div aria-hidden="true" className="space-y-3 py-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="border-line-soft h-14 animate-pulse border-b" />
              ))}
            </div>
          ) : favorites.items.length === 0 ? (
            <div className="space-y-2 py-12 text-center">
              <Heart className="text-muted mx-auto h-6 w-6" />
              <p className="text-ink text-base font-medium">No saved tracks yet</p>
              <p className="text-muted text-sm">
                Click the heart in the player to build your favorites list.
              </p>
            </div>
          ) : (
            <ul className="divide-line-soft border-line bg-surface divide-y rounded-xl border px-2">
              {favorites.items.map((item, index) => {
                const track = tracks[index];
                const isPending = favorites.isPending(track);
                const isCurrent = trackKey(item) === currentKey;

                return (
                  <li
                    key={item.track_id}
                    className={`flex items-center gap-3 rounded-lg transition-colors ${
                      isCurrent ? "bg-accent-soft" : "hover:bg-page"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className="focus-visible:ring-accent/50 flex min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-lg px-2 py-3.5 text-left focus:outline-none focus-visible:ring-2"
                    >
                      <span
                        className={`w-6 shrink-0 text-center text-sm tabular-nums ${
                          isCurrent ? "text-accent font-semibold" : "text-muted"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover
                        url={item.cover_url}
                        alt={item.title}
                        className="border-line-soft h-12 w-12 shrink-0 rounded-lg border"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-base font-semibold ${
                            isCurrent ? "text-accent" : "text-ink"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-muted mt-0.5 block truncate text-sm">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="text-muted shrink-0 text-sm tabular-nums">
                        {formatDuration(item.duration_s)}
                      </span>
                    </button>

                    <IconButton
                      aria-label={`Remove ${item.title} from favorites`}
                      title="Remove from favorites"
                      disabled={isPending}
                      className="text-danger hover:bg-danger-soft mr-1 rounded-full p-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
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
