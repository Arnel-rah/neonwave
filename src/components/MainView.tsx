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
}

const TABS: { id: FeedTab; label: string }[] = [
  { id: "TRENDS", label: "Trends" },
  { id: "CHARTS", label: "Charts" },
  { id: "NEWS", label: "News" },
];

const HEADER_ACTIONS = [
  { id: "notifications", label: "Notifications", icon: <Bell className="w-4 h-4" /> },
  { id: "settings", label: "Settings", icon: <Settings className="w-4 h-4" /> },
  { id: "logout", label: "Logout", icon: <LogOut className="w-4 h-4" /> },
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
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  const isHeroPlaying = currentTrack.id === heroTrack.id && isPlaying;

  return (
    <main className="flex-1 min-w-0 h-full overflow-y-auto px-7 py-6 space-y-6 font-sans">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-7">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative pb-1.5 text-[15px] transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? "text-slate-100 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
                )}
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute left-3.5 right-0 bottom-0 h-0.5 rounded-full bg-[#38bdf8]" />
                )}
              </button>
            );
          })}
        </div>

        {searchOpen && (
          <div className="flex items-center gap-2 bg-[#1c192b] rounded-full px-3.5 py-1.5 w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              className="bg-transparent text-sm text-slate-100 placeholder:text-slate-500 outline-none flex-1 min-w-0"
            />
            <IconButton
              aria-label="Close search"
              className="p-0.5"
              onClick={() => {
                onSearchChange("");
                onToggleSearch(false);
              }}
            >
              <X className="w-3.5 h-3.5" />
            </IconButton>
          </div>
        )}

        <div className="flex items-center gap-3">
          {HEADER_ACTIONS.map((action) => (
            <IconButton
              key={action.id}
              aria-label={action.label}
              className="p-1"
            >
              {action.icon}
            </IconButton>
          ))}
        </div>
      </header>

      <section className="relative h-60 sm:h-64 w-full shrink-0 rounded-2xl overflow-hidden bg-[#1e1035]">
        <img
          src={heroTrack.coverUrl}
          alt={heroTrack.album}
          className="w-full h-full object-cover object-center mix-blend-luminosity opacity-75"
        />
        <div className="absolute inset-0 bg-linear-to-tr from-[#140b24]/95 via-[#701a75]/55 to-[#0e7490]/45" />

        <div className="absolute top-5 left-7">
          <span className="block text-3xl sm:text-4xl font-black tracking-wider text-slate-100 uppercase italic drop-shadow-[0_2px_14px_rgba(232,121,249,0.25)]">
            {heroTrack.album}
          </span>
        </div>

        <div className="absolute inset-x-7 bottom-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-[#38bdf8] font-medium">Our Now</p>
            <h1 className="text-[22px] sm:text-[26px] font-bold text-slate-100 leading-snug mt-0.5">
              {heroTrack.artist} - {heroTrack.title}
            </h1>
          </div>

          <Button variant="primary" size="md" onClick={onPlayHero}>
            {isHeroPlaying ? "Playing" : "Listen Now"}
          </Button>
        </div>
      </section>

      <section className="space-y-3.5">
        <h2 className="text-[17px] font-bold text-slate-100">
          Hottest releases this week
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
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