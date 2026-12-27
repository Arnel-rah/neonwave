import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  LayoutGrid,
  List,
  LogOut,
  Play,
  Search,
  Settings,
  X,
} from "lucide-react";

import type { FeedTab, Track } from "../types/music";
import { Button } from "./ui/Button";
import { IconButton } from "./ui/IconButton";
import { PlayingBars } from "./ui/PlayingBars";
import { TrackCard } from "./ui/TrackCard";

type ViewMode = "grid" | "list";
type SortKey = "default" | "title" | "album" | "duration";
type SortDir = "asc" | "desc";

const VIEW_MODE_KEY = "auralis:popularViewMode";
const SORT_KEY_STORAGE = "auralis:popularSortKey";
const SORT_DIR_STORAGE = "auralis:popularSortDir";

function readInitialViewMode(): ViewMode {
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_KEY);
    return saved === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

function readInitialSortKey(): SortKey {
  try {
    const saved = window.localStorage.getItem(SORT_KEY_STORAGE);
    if (saved === "title" || saved === "album" || saved === "duration") return saved;
    return "default";
  } catch {
    return "default";
  }
}

function readInitialSortDir(): SortDir {
  try {
    const saved = window.localStorage.getItem(SORT_DIR_STORAGE);
    return saved === "desc" ? "desc" : "asc";
  } catch {
    return "asc";
  }
}

interface MainViewProps {
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  searchOpen: boolean;
  onToggleSearch: (open: boolean) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  heroTrack: Track;
  hottestTracks: Track[];
  popularTracks: Track[];
  currentTrack: Track;
  isPlaying: boolean;
  onSelectTrack: (track: Track) => void;
  onPlayHero: () => void;
  isAuthenticated: boolean;
  onLogout: () => void;
}

const TABS: { id: FeedTab; label: string }[] = [
  { id: "TRENDS", label: "Trends" },
  { id: "CHARTS", label: "Charts" },
  { id: "NEWS", label: "News" },
];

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
  activeTab,
  onSelectTab,
  searchOpen,
  onToggleSearch,
  searchQuery,
  onSearchChange,
  heroTrack,
  hottestTracks,
  popularTracks,
  currentTrack,
  isPlaying,
  onSelectTrack,
  onPlayHero,
  isAuthenticated,
  onLogout,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [popularViewMode, setPopularViewMode] = useState<ViewMode>(readInitialViewMode);
  const [sortKey, setSortKey] = useState<SortKey>(readInitialSortKey);
  const [sortDir, setSortDir] = useState<SortDir>(readInitialSortDir);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, popularViewMode);
      window.localStorage.setItem(SORT_KEY_STORAGE, sortKey);
      window.localStorage.setItem(SORT_DIR_STORAGE, sortDir);
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }, [popularViewMode, sortKey, sortDir]);

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  const displayedPopularTracks = useMemo(() => {
    if (sortKey === "default") return popularTracks;

    const factor = sortDir === "asc" ? 1 : -1;
    return [...popularTracks].sort((a, b) => {
      if (sortKey === "duration") {
        const da = Number.isFinite(a.duration) ? a.duration : 0;
        const db = Number.isFinite(b.duration) ? b.duration : 0;
        return (da - db) * factor;
      }
      const va = (a[sortKey] || "").toLowerCase();
      const vb = (b[sortKey] || "").toLowerCase();
      return va.localeCompare(vb) * factor;
    });
  }, [popularTracks, sortKey, sortDir]);

  const handleSort = (key: Exclude<SortKey, "default">) => {
    setFocusedIndex(-1);
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortKey("default");
      setSortDir("asc");
    }
  };

  useEffect(() => {
    if (popularViewMode !== "list" || displayedPopularTracks.length === 0) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || el?.isContentEditable) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = prev < displayedPopularTracks.length - 1 ? prev + 1 : 0;
          rowRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = prev > 0 ? prev - 1 : displayedPopularTracks.length - 1;
          rowRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (
        e.key === "Enter" &&
        focusedIndex >= 0 &&
        focusedIndex < displayedPopularTracks.length
      ) {
        const track = displayedPopularTracks[focusedIndex];
        if (track) {
          e.preventDefault();
          onSelectTrack(track);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [displayedPopularTracks, focusedIndex, onSelectTrack, popularViewMode]);

  const renderSortIcon = (key: Exclude<SortKey, "default">) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 opacity-45" />;
    return sortDir === "asc" ? (
      <ArrowUp className="text-accent h-3 w-3" />
    ) : (
      <ArrowDown className="text-accent h-3 w-3" />
    );
  };

  const isHeroPlaying = currentTrack.id === heroTrack.id && isPlaying;
  const heroCoverUrl = heroTrack.coverUrl || currentTrack.coverUrl;

  return (
    <main className="text-ink h-full min-w-0 flex-1 space-y-8 overflow-y-auto bg-transparent px-7 py-6 font-sans text-[15px]">
      <header className="border-line flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-6">
          {TABS.map((tab, index) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`focus-visible:outline-accent relative cursor-pointer pb-2 font-mono text-[11px] font-bold tracking-[0.14em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${
                  active ? "text-accent" : "text-muted hover:text-magenta"
                }`}
              >
                <span aria-hidden="true" className="text-magenta mr-1.5 text-[9px]">
                  0{index + 1}
                </span>
                <span>{tab.label}</span>
                {active && (
                  <span className="bg-accent absolute right-0 bottom-0 left-0 h-0.5 shadow-[0_0_10px_rgba(0,240,255,0.8)]" />
                )}
              </button>
            );
          })}
        </div>

        {searchOpen ? (
          <div className="border-line bg-page/80 focus-within:border-accent flex w-64 items-center gap-2 border-2 px-3.5 py-1.5 transition-all focus-within:shadow-[0_0_18px_rgba(0,240,255,0.16)]">
            <Search className="text-accent h-4 w-4 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search tracks or artists..."
              className="text-ink placeholder:text-faint min-w-0 flex-1 bg-transparent font-mono text-xs outline-none"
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
            className="border-line bg-page/70 text-muted hover:border-accent hover:text-accent flex cursor-pointer items-center gap-2.5 border px-3 py-1.5 font-mono text-[10px] tracking-[0.16em] uppercase transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search</span>
            <span className="border-line text-accent border px-1 text-[9px]">^K</span>
          </button>
        )}

        <div className="flex items-center gap-1.5">
          {HEADER_ACTIONS.map((action) => (
            <IconButton
              key={action.id}
              aria-label={action.label}
              className="border-line bg-page/70 hover:border-accent hover:text-accent border p-1.5"
            >
              {action.icon}
            </IconButton>
          ))}
          {isAuthenticated && (
            <IconButton
              aria-label="Logout"
              className="border-line bg-page/70 hover:border-magenta hover:text-magenta border p-1.5"
              onClick={onLogout}
            >
              <LogOut className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </header>

      <section className="cyber-hero cyber-frame border-line relative flex flex-col gap-6 overflow-hidden border p-5 sm:flex-row sm:items-end sm:p-7">
        {heroCoverUrl && (
          <div className="cyber-scanlines border-accent bg-subtle relative h-44 w-44 shrink-0 overflow-hidden border-2 shadow-[10px_10px_0_0_rgba(255,43,214,0.32),0_0_30px_rgba(0,240,255,0.15)] sm:h-52 sm:w-52">
            <img
              src={heroCoverUrl}
              alt={heroTrack.album}
              decoding="async"
              className="h-full w-full object-cover"
            />
            <span
              aria-hidden="true"
              className="via-magenta to-accent from-accent absolute inset-x-0 bottom-0 h-0.5 bg-linear-to-r"
            />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-3">
          <p className="neon-magenta font-mono text-[10px] font-bold tracking-[0.28em] uppercase">
            // Featured transmission
          </p>

          <h1 className="chromatic-text text-ink font-display text-3xl leading-[0.95] font-black tracking-[-0.02em] break-words uppercase sm:text-5xl">
            {heroTrack.title}
          </h1>
          <p className="text-ink-2 font-mono text-sm font-bold tracking-[0.08em] uppercase sm:text-base">
            {heroTrack.artist}
          </p>
          <div className="text-muted flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] tracking-wider uppercase">
            <span className="border-line bg-page/60 border px-2 py-0.5">{heroTrack.album}</span>
            {heroTrack.year && (
              <>
                <span aria-hidden="true" className="text-line">
                  //
                </span>
                <span>{heroTrack.year}</span>
              </>
            )}
            {heroTrack.duration > 0 && (
              <>
                <span aria-hidden="true" className="text-line">
                  //
                </span>
                <span>{formatDuration(heroTrack.duration)}</span>
              </>
            )}
          </div>

          <div className="pt-2">
            <Button
              variant="primary"
              size="md"
              className="gap-2 px-5"
              onClick={onPlayHero}
              aria-label={isHeroPlaying ? "Playing" : `Play ${heroTrack.title}`}
            >
              {isHeroPlaying ? (
                <PlayingBars className="h-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              )}
              {isHeroPlaying ? "Playing" : "Listen Now"}
            </Button>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="text-faint pointer-events-none absolute right-4 bottom-3 font-mono text-[8px] tracking-[0.26em] uppercase"
        >
          Auralis FM // 88.4
        </span>
      </section>

      <div className="border-line bg-page/50 flex items-center gap-3 overflow-hidden border px-3 py-1.5 font-mono text-[9px] tracking-[0.2em] uppercase">
        <span className="bg-accent shrink-0 px-1.5 py-0.5 font-bold text-[#041116]">On Air</span>
        <span className="text-muted truncate">
          {heroTrack.artist} — {heroTrack.title} // Night signal archive // Retro cyber radio
        </span>
      </div>

      {popularViewMode === "grid" && (
        <section className="space-y-4">
          <div className="border-line flex items-baseline justify-between gap-4 border-b pb-2">
            <h2 className="neon-cyan font-display text-sm font-extrabold tracking-[0.16em] uppercase">
              Hottest releases this week
            </h2>
            <span className="text-magenta font-mono text-[10px] tracking-[0.14em] uppercase tabular-nums">
              {hottestTracks.length} tracks
            </span>
          </div>

          <div className="grid w-full grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
            {hottestTracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                isActive={track.id === currentTrack.id}
                isPlaying={track.id === currentTrack.id && isPlaying}
                titleText={track.artist}
                subtitleText={track.subtitle ?? track.title}
                onSelect={onSelectTrack}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4 pb-6">
        <div className="border-line flex items-center justify-between gap-4 border-b pb-2">
          <div className="flex items-baseline gap-3">
            <h2 className="neon-cyan font-display text-sm font-extrabold tracking-[0.16em] uppercase">
              Most Popular
            </h2>
            <span className="text-magenta font-mono text-[10px] tracking-[0.14em] uppercase tabular-nums">
              {displayedPopularTracks.length} tracks
            </span>
          </div>

          <div role="group" aria-label="Most Popular layout" className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={popularViewMode === "grid"}
              onClick={() => setPopularViewMode("grid")}
              className={`focus-visible:outline-accent flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.12em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                popularViewMode === "grid"
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line text-muted hover:border-magenta hover:text-magenta"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Grid</span>
            </button>

            <button
              type="button"
              aria-pressed={popularViewMode === "list"}
              onClick={() => setPopularViewMode("list")}
              className={`focus-visible:outline-accent flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.12em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                popularViewMode === "list"
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line text-muted hover:border-magenta hover:text-magenta"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>

        {popularViewMode === "grid" ? (
          <div className="grid w-full grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
            {displayedPopularTracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                isActive={track.id === currentTrack.id}
                isPlaying={track.id === currentTrack.id && isPlaying}
                titleText={track.title}
                subtitleText={track.artist}
                onSelect={onSelectTrack}
              />
            ))}
          </div>
        ) : (
          <div className="cyber-panel border-line w-full border">
            <div className="border-line bg-page/60 text-muted grid grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,1.2fr)_4.5rem] items-center gap-3 border-b px-3 py-2.5 font-mono text-[10px] tracking-[0.18em] uppercase">
              <span>#</span>
              <button
                type="button"
                onClick={() => handleSort("title")}
                className="hover:text-accent focus-visible:outline-accent flex w-fit cursor-pointer items-center gap-1.5 rounded-none uppercase focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span>Track</span>
                {renderSortIcon("title")}
              </button>
              <button
                type="button"
                onClick={() => handleSort("album")}
                className="hover:text-accent focus-visible:outline-accent hidden w-fit cursor-pointer items-center gap-1.5 rounded-none uppercase focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex"
              >
                <span>Album</span>
                {renderSortIcon("album")}
              </button>
              <button
                type="button"
                onClick={() => handleSort("duration")}
                className="hover:text-accent focus-visible:outline-accent ml-auto flex w-fit cursor-pointer items-center gap-1.5 rounded-none uppercase focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span>Time</span>
                {renderSortIcon("duration")}
              </button>
            </div>

            <div className="divide-line-soft divide-y">
              {displayedPopularTracks.map((track, idx) => {
                const isCurrent = track.id === currentTrack.id;
                const isTrackPlaying = isCurrent && isPlaying;
                const isFocused = idx === focusedIndex;

                return (
                  <button
                    key={track.id}
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => setFocusedIndex(idx)}
                    onClick={() => {
                      setFocusedIndex(idx);
                      onSelectTrack(track);
                    }}
                    className={`group focus-visible:ring-accent/50 grid w-full cursor-pointer grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,1.2fr)_4.5rem] items-center gap-3 border-l-2 px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset ${
                      isCurrent
                        ? "border-accent bg-accent-soft"
                        : isFocused
                          ? "border-magenta bg-subtle"
                          : "hover:bg-subtle border-transparent"
                    }`}
                  >
                    <span className="text-muted flex items-center font-mono text-xs tabular-nums">
                      {isTrackPlaying ? (
                        <PlayingBars className="h-4" />
                      ) : (
                        <span
                          className={
                            isCurrent
                              ? "text-accent font-bold"
                              : isFocused
                                ? "text-magenta"
                                : "group-hover:text-accent"
                          }
                        >
                          {track.number || String(idx + 1).padStart(2, "0")}
                        </span>
                      )}
                    </span>

                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={track.coverUrl}
                        alt={track.album}
                        decoding="async"
                        className="border-line h-10 w-10 shrink-0 rounded-none border object-cover"
                      />
                      <div className="min-w-0">
                        <p
                          className={`font-display truncate text-xs font-bold tracking-[0.02em] uppercase ${
                            isCurrent ? "neon-cyan" : "text-ink group-hover:text-magenta"
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-muted truncate font-mono text-[11px]">{track.artist}</p>
                      </div>
                    </div>

                    <span className="text-muted hidden truncate font-mono text-[11px] sm:block">
                      {track.album}
                    </span>

                    <span className="text-muted text-right font-mono text-[11px] tabular-nums">
                      {formatDuration(track.duration)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </main>
  );
};
