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
    <main className="h-full min-w-0 flex-1 space-y-6 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <header className="border-line flex flex-wrap items-end justify-between gap-4 border-b pb-4">
        <div className="space-y-1">
          <p className="neon-magenta font-mono text-[12px] font-bold tracking-[0.28em] uppercase">
            // Local archive
          </p>
          <div className="flex items-baseline gap-3">
            <h1 className="chromatic-text text-ink font-display text-3xl font-black tracking-tight uppercase">
              Saved
            </h1>
            {signedIn && favorites.items.length > 0 && (
              <span className="text-magenta font-mono text-[12px] tracking-[0.14em] uppercase tabular-nums">
                {favorites.items.length} {favorites.items.length === 1 ? "track" : "tracks"}
              </span>
            )}
          </div>
        </div>

        {signedIn && favorites.items.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onPlayQueue(tracks, 0)}
              className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent inline-flex cursor-pointer items-center gap-2 border px-4 py-2 font-mono text-sm font-bold tracking-[0.1em] uppercase shadow-[0_0_14px_rgba(0,240,255,0.12)] transition-colors hover:bg-[#0a3d50] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Play all
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="border-line bg-page/60 text-ink-2 hover:border-magenta hover:text-magenta focus-visible:outline-accent inline-flex cursor-pointer items-center gap-2 border px-4 py-2 font-mono text-[13px] font-bold tracking-[0.14em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <Download className="h-3.5 w-3.5" />
              Export M3U
            </button>
          </div>
        )}
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="space-y-3 py-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="border-line bg-subtle/50 h-14 animate-pulse border-b" />
          ))}
        </div>
      ) : !signedIn ? (
        <div className="cyber-panel border-line space-y-4 border border-dashed px-6 py-10 text-center">
          <p className="text-muted font-mono text-xs">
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
              className="border-danger bg-danger-soft text-danger rounded-none border px-4 py-3 font-mono text-xs"
            >
              {favorites.error}
            </p>
          )}

          {favorites.loading && favorites.items.length === 0 ? (
            <div aria-hidden="true" className="space-y-3 py-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="border-line bg-subtle/50 h-14 animate-pulse border-b" />
              ))}
            </div>
          ) : favorites.items.length === 0 ? (
            <div className="cyber-panel border-line space-y-2 border border-dashed px-6 py-12 text-center">
              <Heart className="text-magenta mx-auto h-6 w-6" />
              <p className="text-ink font-display text-sm font-bold tracking-[0.04em] uppercase">
                No saved tracks yet
              </p>
              <p className="text-muted font-mono text-[13px]">
                Click the heart in the player to build your favorites list.
              </p>
            </div>
          ) : (
            <ul className="divide-line-soft border-line bg-page/55 divide-y border">
              {favorites.items.map((item, index) => {
                const track = tracks[index];
                const isPending = favorites.isPending(track);
                const isCurrent = trackKey(item) === currentKey;

                return (
                  <li
                    key={item.track_id}
                    className={`flex items-center gap-3 border-l-2 transition-colors ${
                      isCurrent
                        ? "border-accent bg-accent-soft"
                        : "hover:bg-subtle border-transparent"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueue(tracks, index)}
                      className="focus-visible:ring-accent/50 flex min-w-0 flex-1 cursor-pointer items-center gap-4 px-3 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset"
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
                        className="border-line h-12 w-12 shrink-0 rounded-none border"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`font-display block truncate text-sm font-bold tracking-[0.02em] uppercase ${
                            isCurrent ? "neon-cyan" : "text-ink"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-muted mt-0.5 block truncate font-mono text-[13px]">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="text-muted shrink-0 font-mono text-[13px] tabular-nums">
                        {formatDuration(item.duration_s)}
                      </span>
                    </button>

                    <IconButton
                      aria-label={`Remove ${item.title} from favorites`}
                      title="Remove from favorites"
                      disabled={isPending}
                      className="text-magenta hover:bg-magenta-soft hover:border-magenta mr-2 rounded-none border border-transparent p-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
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
