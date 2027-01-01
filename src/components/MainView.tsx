import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { FolderOpen, LogOut, Play, Search, Settings, X } from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Cover } from "../profile/Cover";
import { HomeSocial } from "../profile/HomeSocial";
import type { RepeatMode, Track } from "../types/music";
import { Button } from "./ui/Button";
import { NotificationBell } from "./NotificationBell";
import { SettingsPanel } from "./SettingsPanel";
import { IconButton } from "./ui/IconButton";
import { PlayingBars } from "./ui/PlayingBars";

interface MainViewProps {
  searchOpen: boolean;
  onToggleSearch: (open: boolean) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchableTracks: Track[];
  isPlaying: boolean;
  onSelectTrack: (track: Track) => void;
  onPlayHero: () => void;
  userName: string | null;
  isAuthenticated: boolean;
  authStatus: AuthStatus;
  onLogin: () => void;
  onOpenFriends: () => void;
  onLogout: () => void;
  onImportFolder: (files: FileList) => void;
  active?: boolean;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export const MainView: React.FC<MainViewProps> = ({
  searchOpen,
  onToggleSearch,
  searchQuery,
  onSearchChange,
  searchableTracks,
  isPlaying,
  onSelectTrack,
  onPlayHero,
  userName,
  isAuthenticated,
  authStatus,
  onLogin,
  onOpenFriends,
  onLogout,
  onImportFolder,
  active = true,
  volume,
  muted,
  shuffle,
  repeatMode,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const panelOpen = active && settingsOpen;

  useEffect(() => {
    folderInputRef.current?.setAttribute("webkitdirectory", "");
  }, []);

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  const query = searchQuery.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!query) return [];
    return searchableTracks.filter(
      (track) =>
        track.title.toLowerCase().includes(query) ||
        track.artist.toLowerCase().includes(query) ||
        track.album.toLowerCase().includes(query),
    );
  }, [query, searchableTracks]);

  return (
    <>
      <main className="text-ink h-full min-h-0 min-w-0 flex-1 overflow-y-auto bg-transparent px-4 py-5 font-sans text-[16px] sm:px-7 sm:py-7 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3 sm:mb-8 sm:gap-4">
            {searchOpen ? (
              <div className="flex h-9 w-full max-w-sm items-center gap-2.5">
                <Search className="text-accent h-4 w-4 shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search tracks or artists..."
                  className="text-ink placeholder:text-faint min-w-0 flex-1 bg-transparent font-mono text-sm outline-none"
                />
                <IconButton
                  aria-label="Close search"
                  className="text-muted hover:text-magenta p-1 transition-colors"
                  onClick={() => {
                    onSearchChange("");
                    onToggleSearch(false);
                  }}
                >
                  <X className="h-4 w-4" />
                </IconButton>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onToggleSearch(true)}
                className="group border-line-soft bg-surface/75 text-muted hover:border-accent/40 hover:text-accent flex min-h-10 cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2 font-sans text-sm transition-colors"
              >
                <Search className="text-accent h-4 w-4 shrink-0" />
                <span>Search</span>
              </button>
            )}

            <div className="flex items-center gap-1">
              <input
                ref={folderInputRef}
                type="file"
                multiple
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onImportFolder(e.target.files);
                  }
                  e.target.value = "";
                }}
              />
              <IconButton
                aria-label="Open local music folder"
                title="Open local music folder"
                className="hover:text-magenta rounded-full p-2"
                onClick={() => folderInputRef.current?.click()}
              >
                <FolderOpen className="h-4 w-4" />
              </IconButton>
              <NotificationBell enabled={isAuthenticated} active={active} onLogin={onLogin} />
              <IconButton
                aria-label="Settings"
                aria-expanded={panelOpen}
                aria-controls="settings-panel"
                active={panelOpen}
                className="hover:text-accent rounded-lg p-2"
                onClick={() => setSettingsOpen(true)}
              >
                <Settings className="h-4 w-4" />
              </IconButton>
              {isAuthenticated && (
                <IconButton
                  aria-label="Logout"
                  className="hover:text-magenta rounded-lg p-2"
                  onClick={onLogout}
                >
                  <LogOut className="h-4 w-4" />
                </IconButton>
              )}
            </div>
          </header>

          {query ? (
            <section aria-label="Search results" className="pb-10">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
                <h2 className="text-ink font-display text-2xl font-bold tracking-[-0.01em]">
                  Search results
                </h2>
                <span className="text-muted font-mono text-[12px] tracking-[0.16em] uppercase">
                  {searchResults.length} {searchResults.length === 1 ? "track" : "tracks"}
                </span>
              </div>

              {searchResults.length === 0 ? (
                <p className="text-muted py-12 text-center font-mono text-[14px]">
                  No tracks found for “{searchQuery.trim()}”.
                </p>
              ) : (
                <ul className="divide-line-soft divide-y">
                  {searchResults.map((track) => (
                    <li key={track.id}>
                      <button
                        type="button"
                        onClick={() => onSelectTrack(track)}
                        className="group focus-visible:outline-accent hover:bg-surface/70 flex w-full cursor-pointer items-center gap-3.5 rounded-xl px-2 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                      >
                        <Cover
                          url={track.coverUrl}
                          alt={track.album}
                          className="h-12 w-12 rounded-lg"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="text-ink group-hover:text-accent block truncate text-sm font-semibold transition-colors">
                            {track.title}
                          </span>
                          <span className="text-muted block truncate text-sm">
                            {track.artist} · {track.album}
                          </span>
                        </span>
                        <span className="text-muted hidden font-mono text-[13px] tabular-nums sm:block">
                          {formatDuration(track.duration)}
                        </span>
                        <Play
                          className="text-accent h-4 w-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <>
              <section className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-magenta mb-2 font-sans text-sm font-semibold">
                    {userName ? `Good to see you, ${userName}` : "Your music, your people"}
                  </p>
                  <h1 className="text-ink font-display text-3xl leading-tight font-bold sm:text-4xl">
                    Your listening feed
                  </h1>
                </div>
                <Button
                  variant="primary"
                  size="md"
                  className="gap-2"
                  onClick={onPlayHero}
                  aria-label={isPlaying ? "Playing" : "Start listening"}
                >
                  {isPlaying ? (
                    <PlayingBars className="h-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  )}
                  {isPlaying ? "Playing" : "Listen now"}
                </Button>
              </section>

              <div className="space-y-10">
                <HomeSocial
                  authStatus={authStatus}
                  onLogin={onLogin}
                  onOpenFriends={onOpenFriends}
                />
                <section aria-labelledby="home-tracks-heading" className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-muted mb-1 text-sm">
                        A little inspiration for your next play
                      </p>
                      <h2
                        id="home-tracks-heading"
                        className="text-ink font-display text-xl font-bold sm:text-2xl"
                      >
                        Picked for you
                      </h2>
                    </div>
                    <span className="text-muted font-mono text-xs tabular-nums">
                      {String(Math.min(searchableTracks.length, 6)).padStart(2, "0")} tracks
                    </span>
                  </div>
                  {searchableTracks.length === 0 ? (
                    <p className="border-line-soft bg-surface/60 text-muted rounded-xl border px-5 py-8 text-center text-sm">
                      Import a music folder to start building your feed.
                    </p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                      {searchableTracks.slice(0, 6).map((track) => (
                        <li key={track.id} className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectTrack(track)}
                            className="group focus-visible:outline-accent block w-full cursor-pointer rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-4"
                          >
                            <span className="bg-subtle border-line-soft relative mb-3 block aspect-square overflow-hidden rounded-xl border">
                              <Cover
                                url={track.coverUrl}
                                alt={track.album}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                              />
                              <span className="bg-page/85 text-accent absolute right-3 bottom-3 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                              </span>
                            </span>
                            <span className="text-ink group-hover:text-accent block truncate text-sm font-semibold transition-colors">
                              {track.title}
                            </span>
                            <span className="text-muted mt-1 block truncate text-sm">
                              {track.artist} · {track.album}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </main>

      <AnimatePresence>
        {panelOpen && (
          <SettingsPanel
            key="settings-panel"
            onClose={closeSettings}
            volume={volume}
            muted={muted}
            shuffle={shuffle}
            repeatMode={repeatMode}
            onVolumeChange={onVolumeChange}
            onToggleMute={onToggleMute}
            onToggleShuffle={onToggleShuffle}
            onCycleRepeat={onCycleRepeat}
            onLogin={onLogin}
          />
        )}
      </AnimatePresence>
    </>
  );
};
