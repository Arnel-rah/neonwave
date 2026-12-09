import React, { useRef, useEffect } from "react";
import { Bell, Settings, LogOut, Search, X } from "lucide-react";
import { FeedTab, Track } from "../types/music";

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

  return (
    <main className="flex-1 min-w-0 h-full overflow-y-auto px-7 py-6 space-y-6 font-sans">
      {/* Barre haute : Trends / Charts / News + icônes à droite */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-7">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative pb-1.5 text-[14px] transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? "text-white font-semibold"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                {active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
                )}
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute left-3.5 right-0 bottom-0 h-[2px] rounded-full bg-[#4ade80]" />
                )}
              </button>
            );
          })}
        </div>

        {searchOpen && (
          <div className="flex items-center gap-2 bg-[#2a2a2a] rounded-full px-3.5 py-1.5 w-60">
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              className="bg-transparent text-[13px] text-white placeholder:text-neutral-500 outline-none flex-1 min-w-0"
            />
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                onToggleSearch(false);
              }}
              className="text-neutral-400 hover:text-white cursor-pointer"
              aria-label="Close search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-4 text-neutral-400">
          <button
            type="button"
            className="hover:text-white transition-colors cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="hover:text-white transition-colors cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="hover:text-white transition-colors cursor-pointer"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="relative h-60 sm:h-64 w-full shrink-0 rounded-2xl overflow-hidden bg-[#b8291e]">
        <img
          src={heroTrack.coverUrl}
          alt={heroTrack.album}
          className="w-full h-full object-cover object-center mix-blend-luminosity opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#9e1b12]/85 via-[#c92a1d]/45 to-[#d93829]/30" />

        {/* Gros titre en haut à gauche */}
        <div className="absolute top-5 left-7">
          <span className="block text-3xl sm:text-4xl font-black tracking-wider text-white uppercase italic drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)]">
            {heroTrack.album}
          </span>
        </div>

        <div className="absolute inset-x-7 bottom-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-[13px] text-white/85 font-medium">Our Now</p>
            <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug mt-0.5">
              {heroTrack.artist} - {heroTrack.title}
            </h1>
          </div>

          <button
            type="button"
            onClick={onPlayHero}
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full border border-[#bbf7d0]/80 bg-linear-to-br from-[#4ade80] to-[#22c55e] px-6 text-[13px] font-semibold text-[#07120b] shadow-[0_7px_20px_rgba(34,197,94,0.24),inset_0_1px_rgba(255,255,255,0.28)] transition-[transform,box-shadow,filter] duration-150 ease-out hover:-translate-y-px hover:brightness-[1.02] hover:shadow-[0_8px_21px_rgba(34,197,94,0.28),inset_0_1px_rgba(255,255,255,0.3)] active:translate-y-0 active:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#bbf7d0] cursor-pointer"
          >
            {currentTrack.id === heroTrack.id && isPlaying
              ? "Playing"
              : "Listen Now"}
          </button>
        </div>
      </section>

      {/* Hottest releases this week : pleine largeur sur 4 colonnes */}
      <section className="space-y-3.5">
        <h2 className="text-base font-bold text-white">
          Hottest releases this week
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
          {hottestTracks.map((track) => {
            const isActive = track.id === currentTrack.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(track)}
                className="w-full min-w-0 text-left cursor-pointer focus:outline-none"
              >
                <div
                  className={`aspect-square w-full rounded-2xl overflow-hidden bg-[#292929] ${
                    isActive ? "ring-2 ring-[#4ade80]" : ""
                  }`}
                >
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p
                  className={`mt-2.5 text-[14px] font-semibold truncate ${
                    isActive ? "text-[#4ade80]" : "text-white"
                  }`}
                >
                  {track.artist}
                </p>
                <p className="text-xs text-neutral-400 truncate mt-0.5">
                  {track.subtitle ?? track.title}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Most Popular : pleine largeur sur 4 colonnes */}
      <section className="space-y-3.5 pb-4">
        <h2 className="text-base font-bold text-white">Most Popular</h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
          {popularTracks.map((track) => {
            const isActive = track.id === currentTrack.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(track)}
                className="w-full min-w-0 text-left cursor-pointer focus:outline-none"
              >
                <div
                  className={`aspect-square w-full rounded-2xl overflow-hidden bg-[#292929] ${
                    isActive ? "ring-2 ring-[#4ade80]" : ""
                  }`}
                >
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p
                  className={`mt-2.5 text-[14px] font-semibold truncate ${
                    isActive ? "text-[#4ade80]" : "text-white"
                  }`}
                >
                  {track.title}
                </p>
                <p className="text-xs text-neutral-400 truncate mt-0.5">
                  {track.artist}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};