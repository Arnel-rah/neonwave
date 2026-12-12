import React, { useRef, useEffect } from "react";
import { Bell, Settings, LogOut, Search, X } from "lucide-react";
import { FeedTab, Track } from "../types/music";
import { Button } from "./ui/Button";
import { IconButton } from "./ui/IconButton";
import { TrackCard } from "./ui/TrackCard";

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

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  const isHeroPlaying = currentTrack.id === heroTrack.id && isPlaying;

  return (
    <main className="h-full min-w-0 flex-1 space-y-6 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-7">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative flex cursor-pointer items-center gap-1.5 pb-1.5 text-[15px] transition-colors ${
                  active ? "font-semibold text-slate-100" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
                )}
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute right-0 bottom-0 left-3.5 h-0.5 rounded-full bg-[#38bdf8]" />
                )}
              </button>
            );
          })}
        </div>

        {searchOpen && (
          <div className="flex w-60 items-center gap-2 rounded-full bg-[#1c192b] px-3.5 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
            />
            <IconButton
              aria-label="Close search"
              className="p-0.5"
              onClick={() => {
                onSearchChange("");
                onToggleSearch(false);
              }}
            >
              <X className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        )}

        <div className="flex items-center gap-3">
          {HEADER_ACTIONS.map((action) => (
            <IconButton key={action.id} aria-label={action.label} className="p-1">
              {action.icon}
            </IconButton>
          ))}
          {isAuthenticated && (
            <IconButton aria-label="Logout" className="p-1" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </header>

      <section className="relative h-60 w-full shrink-0 overflow-hidden rounded-2xl bg-[#1e1035] sm:h-64">
        <img
          src={heroTrack.coverUrl}
          alt={heroTrack.album}
          className="h-full w-full object-cover object-center opacity-75 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-linear-to-tr from-[#140b24]/95 via-[#701a75]/55 to-[#0e7490]/45" />

        <div className="absolute top-5 left-7">
          <span className="block text-3xl font-black tracking-wider text-slate-100 uppercase italic drop-shadow-[0_2px_14px_rgba(232,121,249,0.25)] sm:text-4xl">
            {heroTrack.album}
          </span>
        </div>

        <div className="absolute inset-x-7 bottom-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#38bdf8]">Our Now</p>
            <h1 className="mt-0.5 text-[22px] leading-snug font-bold text-slate-100 sm:text-[26px]">
              {heroTrack.artist} - {heroTrack.title}
            </h1>
          </div>

          <Button variant="primary" size="md" onClick={onPlayHero}>
            {isHeroPlaying ? "Playing" : "Listen Now"}
          </Button>
        </div>
      </section>

      <section className="space-y-3.5">
        <h2 className="text-[17px] font-bold text-slate-100">Hottest releases this week</h2>
        <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-4">
          {hottestTracks.map((track) => (
            <TrackCard
              key={track.id}
              track={track}
              isActive={track.id === currentTrack.id}
              titleText={track.artist}
              subtitleText={track.subtitle ?? track.title}
              onSelect={onSelectTrack}
            />
          ))}
        </div>
      </section>

      <section className="space-y-3.5 pb-4">
        <h2 className="text-[17px] font-bold text-slate-100">Most Popular</h2>
        <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-4">
          {popularTracks.map((track) => (
            <TrackCard
              key={track.id}
              track={track}
              isActive={track.id === currentTrack.id}
              titleText={track.title}
              subtitleText={track.artist}
              onSelect={onSelectTrack}
            />
          ))}
        </div>
      </section>
    </main>
  );
};
