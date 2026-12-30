import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Bell, FolderOpen, LogOut, Play, Search, Settings, X } from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Cover } from "../profile/Cover";
import { HomeSocial } from "../profile/HomeSocial";
import type { RepeatMode, Track } from "../types/music";
import { Button } from "./ui/Button";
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

const HEADER_ACTIONS = [
  { id: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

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
      <main className="text-ink h-full min-w-0 flex-1 overflow-y-auto bg-transparent px-7 py-6 font-sans text-[16px]">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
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
              className="group text-muted hover:text-accent flex cursor-pointer items-center gap-2.5 py-2 font-mono text-[13px] tracking-[0.14em] uppercase transition-colors"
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
              className="hover:text-magenta p-2"
              onClick={() => folderInputRef.current?.click()}
            >
              <FolderOpen className="h-4 w-4" />
            </IconButton>
            {HEADER_ACTIONS.map((action) => (
              <IconButton
                key={action.id}
                aria-label={action.label}
                aria-expanded={action.id === "settings" ? panelOpen : undefined}
                aria-controls={action.id === "settings" ? "settings-panel" : undefined}
                active={action.id === "settings" && panelOpen}
                className="hover:text-accent rounded-lg p-2"
                onClick={action.id === "settings" ? () => setSettingsOpen(true) : undefined}
              >
                {action.icon}
              </IconButton>
            ))}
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
              <h2 className="text-ink font-display text-2xl font-black tracking-[-0.01em] uppercase">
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
              <ul className="divide-y divide-white/[0.05]">
                {searchResults.map((track) => (
                  <li key={track.id}>
                    <button
                      type="button"
                      onClick={() => onSelectTrack(track)}
                      className="group focus-visible:outline-accent flex w-full cursor-pointer items-center gap-3.5 px-1 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                    >
                      <Cover
                        url={track.coverUrl}
                        alt={track.album}
                        className="h-11 w-11 rounded-md"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="text-ink group-hover:text-magenta font-display block truncate text-xs font-bold tracking-[0.02em] uppercase">
                          {track.title}
                        </span>
                        <span className="text-muted block truncate font-mono text-[13px]">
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
            <section className="mb-14 pb-12">
              <div className="max-w-2xl space-y-5">
                <p className="text-magenta font-mono text-[12px] font-bold tracking-[0.22em] uppercase">
                  Your space
                </p>
                <h1 className="chromatic-text text-ink font-display text-4xl leading-[0.92] font-black tracking-[-0.02em] break-words uppercase sm:text-6xl">
                  {userName ? `Welcome back, ${userName}` : "Welcome to Auralis"}
                </h1>
                <p className="text-muted max-w-xl text-[15px] leading-relaxed">
                  A quiet place for your music. Discover new sounds, follow your circle, and keep
                  every listen close.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-3">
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
                    {isPlaying ? "Playing" : "Start listening"}
                  </Button>
                </div>
              </div>
            </section>

            <HomeSocial authStatus={authStatus} onLogin={onLogin} onOpenFriends={onOpenFriends} />
          </>
        )}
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
