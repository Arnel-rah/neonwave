import React, { useEffect, useMemo, useRef } from "react";
import { Bell, FolderOpen, LogOut, Play, Search, Settings, X } from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Cover } from "../profile/Cover";
import { HomeSocial } from "../profile/HomeSocial";
import type { Track } from "../types/music";
import { Button } from "./ui/Button";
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
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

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
    <main className="text-ink h-full min-w-0 flex-1 space-y-9 overflow-y-auto bg-transparent px-7 py-6 font-sans text-[16px]">
      <header className="flex flex-wrap items-center justify-between gap-4">
        {searchOpen ? (
          <div className="border-line focus-within:border-accent flex h-10 w-full max-w-sm items-center gap-2 rounded-xl border bg-white/[0.02] px-3.5 transition-colors">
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
              className="p-0.5"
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
            className="text-muted hover:text-accent hover:border-accent/40 flex h-10 w-full max-w-sm cursor-pointer items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 font-mono text-[14px] tracking-[0.1em] uppercase transition-colors"
          >
            <Search className="text-accent h-4 w-4 shrink-0" />
            <span>Search</span>
            <span className="text-accent/80 ml-auto text-[13px]">^K</span>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <span aria-hidden="true" className="bg-line hidden h-5 w-px sm:block" />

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
                className="hover:text-accent rounded-lg p-2"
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
        </div>
      </header>

      {query ? (
        <section aria-label="Search results" className="space-y-4 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-ink font-display text-2xl font-black tracking-[-0.01em] uppercase">
              Search results
            </h2>
            <span className="text-muted font-mono text-[13px] tracking-[0.12em] uppercase">
              {searchResults.length} {searchResults.length === 1 ? "track" : "tracks"}
            </span>
          </div>

          {searchResults.length === 0 ? (
            <p className="text-muted rounded-xl border border-white/[0.06] bg-white/[0.015] px-4 py-8 text-center font-mono text-[14px]">
              No tracks found for “{searchQuery.trim()}”.
            </p>
          ) : (
            <div className="divide-line-soft divide-y overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.015]">
              {searchResults.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onSelectTrack(track)}
                  className="group hover:bg-subtle focus-visible:outline-accent flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                >
                  <Cover url={track.coverUrl} alt={track.album} className="h-11 w-11" />
                  <span className="min-w-0 flex-1">
                    <span className="text-ink group-hover:text-magenta font-display block truncate text-xs font-bold tracking-[0.02em] uppercase">
                      {track.title}
                    </span>
                    <span className="text-muted block truncate font-mono text-[14px]">
                      {track.artist} · {track.album}
                    </span>
                  </span>
                  <span className="text-muted hidden font-mono text-[14px] tabular-nums sm:block">
                    {formatDuration(track.duration)}
                  </span>
                  <Play className="text-accent h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] px-6 py-8 sm:px-8 sm:py-10">
            <div
              aria-hidden="true"
              className="bg-accent/10 pointer-events-none absolute -top-28 -right-20 h-72 w-72 rounded-full blur-3xl"
            />
            <div
              aria-hidden="true"
              className="bg-magenta/10 pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full blur-3xl"
            />

            <div className="relative max-w-2xl space-y-4">
              <p className="text-magenta font-mono text-[13px] font-bold tracking-[0.18em] uppercase">
                Your space
              </p>
              <h1 className="chromatic-text text-ink font-display text-4xl leading-[0.95] font-black tracking-[-0.02em] break-words uppercase sm:text-6xl">
                {userName ? `Welcome back, ${userName}` : "Welcome to Auralis"}
              </h1>
              <p className="text-muted max-w-xl text-[16px] leading-relaxed">
                A calm corner for your music: jump into new sounds, follow your circle and keep
                every scrobble close.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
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
  );
};
