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
      <ArrowUp className="h-3 w-3 text-cyan-300" />
    ) : (
      <ArrowDown className="h-3 w-3 text-fuchsia-300" />
    );
  };

  const isHeroPlaying = currentTrack.id === heroTrack.id && isPlaying;
  const heroCoverUrl = heroTrack.coverUrl || currentTrack.coverUrl;

  return (
    <main className="h-full min-w-0 flex-1 space-y-7 overflow-y-auto px-7 py-6 font-sans text-[15px]">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-7">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative cursor-pointer rounded-md pb-1.5 text-[16px] tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38bdf8] ${
                  active
                    ? "font-semibold text-cyan-300 drop-shadow-[0_0_10px_rgba(56,189,248,0.45)]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-gradient-to-r from-[#38bdf8] to-[#e879f9] shadow-[0_0_12px_rgba(56,189,248,0.8)]" />
                )}
              </button>
            );
          })}
        </div>

        {searchOpen && (
          <div className="flex w-64 items-center gap-2 rounded-full bg-[#19152a] px-3.5 py-1.5 shadow-[0_0_20px_rgba(56,189,248,0.12)] ring-1 ring-cyan-400/30 transition-shadow duration-200 focus-within:shadow-[0_0_22px_rgba(232,121,249,0.18)] focus-within:ring-fuchsia-400/50">
            <Search className="h-4 w-4 shrink-0 text-cyan-400" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search tracks or artists..."
              className="min-w-0 flex-1 bg-transparent text-[15px] text-slate-100 outline-none placeholder:text-slate-500"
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
        )}

        <div className="flex items-center gap-2.5">
          {HEADER_ACTIONS.map((action) => (
            <IconButton key={action.id} aria-label={action.label} className="p-1.5">
              {action.icon}
            </IconButton>
          ))}
          {isAuthenticated && (
            <IconButton aria-label="Logout" className="p-1.5" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </header>

      <section className="relative h-60 w-full shrink-0 overflow-hidden rounded-2xl bg-[#1a1030] shadow-[0_0_35px_rgba(217,70,239,0.14)] ring-1 ring-fuchsia-500/30 sm:h-64">
        {heroCoverUrl && (
          <img
            src={heroCoverUrl}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover object-center opacity-35 blur-3xl saturate-150"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-tr from-[#120b22]/95 via-[#701a75]/45 to-[#0e7490]/40" />

        <div className="relative z-10 flex h-full items-center justify-between gap-6 px-7 py-5">
          <div className="flex min-w-0 items-center gap-5">
            {heroCoverUrl && (
              <div className="relative h-36 w-36 shrink-0 overflow-hidden rounded-xl bg-black/50 shadow-[0_0_28px_rgba(56,189,248,0.22)] ring-1 ring-cyan-400/40 sm:h-44 sm:w-44">
                <img
                  src={heroCoverUrl}
                  alt={heroTrack.album}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span className="rounded-md bg-fuchsia-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold tracking-wider text-fuchsia-300 uppercase ring-1 ring-fuchsia-400/35">
                  Now Featured
                </span>
                <span className="truncate font-mono text-xs font-semibold tracking-widest text-cyan-300/90 uppercase italic sm:text-sm">
                  {heroTrack.album}
                </span>
              </div>

              <h1 className="truncate text-[26px] font-black tracking-tight text-slate-50 drop-shadow-[0_0_16px_rgba(232,121,249,0.25)] sm:text-[34px]">
                {heroTrack.title}
              </h1>
              <p className="truncate text-[15px] font-medium text-slate-300 sm:text-base">
                {heroTrack.artist}
              </p>
              <div className="flex items-center gap-2 pt-1 font-mono text-[11px] tracking-wider text-slate-400 uppercase">
                {heroTrack.year && (
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 ring-1 ring-white/10">
                    {heroTrack.year}
                  </span>
                )}
                {heroTrack.duration > 0 && <span>{formatDuration(heroTrack.duration)}</span>}
              </div>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            className="shrink-0 gap-2"
            onClick={onPlayHero}
            aria-label={isHeroPlaying ? "Playing" : `Play ${heroTrack.title}`}
          >
            {isHeroPlaying ? (
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-white/60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
              </span>
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
            {isHeroPlaying ? "Playing" : "Listen Now"}
          </Button>
        </div>
      </section>

      {popularViewMode === "grid" && (
        <section className="space-y-3.5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[19px] font-bold tracking-wide text-slate-100">
              Hottest releases this week
            </h2>
            <span className="font-mono text-xs text-cyan-400/75 sm:text-sm">
              {hottestTracks.length} tracks
            </span>
          </div>

          <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-4">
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

      <section className="space-y-3.5 pb-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h2 className="text-[19px] font-bold tracking-wide text-slate-100">Most Popular</h2>
            <span className="font-mono text-xs text-fuchsia-400/80 sm:text-sm">
              {displayedPopularTracks.length} tracks
            </span>
          </div>

          <div
            role="group"
            aria-label="Most Popular layout"
            className="inline-flex items-center rounded-lg bg-[#161226] p-0.5 ring-1 ring-cyan-400/25"
          >
            <button
              type="button"
              aria-pressed={popularViewMode === "grid"}
              onClick={() => setPopularViewMode("grid")}
              className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-all sm:text-[13px] ${
                popularViewMode === "grid"
                  ? "bg-gradient-to-r from-[#38bdf8]/25 to-[#e879f9]/25 text-cyan-200 shadow-[0_0_12px_rgba(56,189,248,0.2)] ring-1 ring-cyan-400/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Grid</span>
            </button>

            <button
              type="button"
              aria-pressed={popularViewMode === "list"}
              onClick={() => setPopularViewMode("list")}
              className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-all sm:text-[13px] ${
                popularViewMode === "list"
                  ? "bg-gradient-to-r from-[#38bdf8]/25 to-[#e879f9]/25 text-fuchsia-200 shadow-[0_0_12px_rgba(232,121,249,0.2)] ring-1 ring-fuchsia-400/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>

        {popularViewMode === "grid" ? (
          <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-4">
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
          <div className="w-full">
            <div className="grid grid-cols-[2.75rem_minmax(0,2fr)_minmax(0,1.2fr)_5rem] items-center gap-3 px-2 py-2 font-mono text-xs tracking-wider text-cyan-300/75 uppercase">
              <span>#</span>
              <button
                type="button"
                onClick={() => handleSort("title")}
                className="flex w-fit cursor-pointer items-center gap-1.5 rounded uppercase hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
              >
                <span>Track</span>
                {renderSortIcon("title")}
              </button>
              <button
                type="button"
                onClick={() => handleSort("album")}
                className="hidden w-fit cursor-pointer items-center gap-1.5 rounded uppercase hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] sm:flex"
              >
                <span>Album</span>
                {renderSortIcon("album")}
              </button>
              <button
                type="button"
                onClick={() => handleSort("duration")}
                className="ml-auto flex w-fit cursor-pointer items-center gap-1.5 rounded uppercase hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
              >
                <span>Time</span>
                {renderSortIcon("duration")}
              </button>
            </div>

            <div className="space-y-1">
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
                    className={`group grid w-full cursor-pointer grid-cols-[2.75rem_minmax(0,2fr)_minmax(0,1.2fr)_5rem] items-center gap-3 px-2 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70 focus-visible:outline-none focus-visible:ring-inset ${
                      isCurrent
                        ? "bg-gradient-to-r from-[#38bdf8]/15 via-[#e879f9]/10 to-transparent"
                        : isFocused
                          ? "bg-white/[0.06]"
                          : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <span className="flex items-center font-mono text-[13px] text-slate-400">
                      {isTrackPlaying ? (
                        <PlayingBars className="h-4" />
                      ) : (
                        <span
                          className={
                            isCurrent
                              ? "text-cyan-300"
                              : isFocused
                                ? "text-fuchsia-300"
                                : "group-hover:text-fuchsia-300"
                          }
                        >
                          {track.number || String(idx + 1).padStart(2, "0")}
                        </span>
                      )}
                    </span>

                    <div className="flex min-w-0 items-center gap-3.5">
                      <img
                        src={track.coverUrl}
                        alt={track.album}
                        decoding="async"
                        className="h-11 w-11 shrink-0 rounded-md object-cover ring-1 ring-white/10"
                      />
                      <div className="min-w-0">
                        <p
                          className={`truncate text-[15px] font-medium ${
                            isCurrent ? "text-cyan-300" : "text-slate-100 group-hover:text-white"
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="truncate text-[13px] text-slate-400">{track.artist}</p>
                      </div>
                    </div>

                    <span className="hidden truncate text-[13px] text-slate-400 sm:block">
                      {track.album}
                    </span>

                    <span className="text-right font-mono text-[13px] text-cyan-200/75">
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
