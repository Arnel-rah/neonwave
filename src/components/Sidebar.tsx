import React, { useEffect, useRef, useState } from "react";
import {
  Compass,
  Headphones,
  House,
  Radio,
  Star,
  Search,
  Wifi,
  WifiOff,
  X,
  ListMusic,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { NavSection, Track } from "../types/music";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  likedCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  tracks: Track[];
  currentTrack: Track;
  volume: number;
  showQueue: boolean;
  onSelectTrack: (track: Track) => void;
  onChangeVolume: (volume: number) => void;
  onToggleQueue: () => void;
}

const MENU_ITEMS: {
  label: string;
  section: NavSection;
  icon: React.ReactNode;
}[] = [
  { label: "Your zone", section: "HOME", icon: <House /> },
  { label: "Browse", section: "EXPLORE", icon: <Compass /> },
  { label: "Radio FM", section: "RECENT", icon: <Radio /> },
  { label: "Playlists", section: "PLAYLISTS", icon: <ListMusic /> },
  { label: "Featured", section: "FAVORITES", icon: <Star /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  likedCount,
  searchQuery,
  onSearchChange,
  tracks,
  currentTrack,
  volume,
  showQueue,
  onSelectTrack,
  onChangeVolume,
  onToggleQueue,
}) => {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [time, setTime] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const updateConnectionStatus = () => setIsOnline(navigator.onLine);

    window.addEventListener("online", updateConnectionStatus);
    window.addEventListener("offline", updateConnectionStatus);
    return () => {
      window.removeEventListener("online", updateConnectionStatus);
      window.removeEventListener("offline", updateConnectionStatus);
    };
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTime(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
      );
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const ConnectionIcon = isOnline ? Wifi : WifiOff;

  return (
    <aside className="library-sidebar">
      <div className="sidebar-profile">
        <div className="sidebar-avatar">
          <Headphones aria-hidden="true" />
        </div>
        <div className="sidebar-profile-copy">
          <strong>VETSO</strong>
          <span>PREMIUM</span>
        </div>
      </div>

      <div className="sidebar-search" role="search">
        <label className="sr-only" htmlFor="music-search">
          Search your music
        </label>
        <Search aria-hidden="true" />
        <input
          id="music-search"
          ref={searchInputRef}
          type="search"
          value={searchQuery}
          aria-keyshortcuts="Control+K Meta+K"
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search tracks, artists..."
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
          >
            <X aria-hidden="true" />
          </button>
        ) : (
          <kbd>Ctrl K</kbd>
        )}
      </div>

      <nav className="library-nav" aria-label="Library navigation">
        {MENU_ITEMS.map(({ label, section, icon }) => {
          const isActive = activeSection === section;
          return (
            <button
              key={section}
              type="button"
              onClick={() => onSelectSection(section)}
              className={`library-nav-item${isActive ? " is-active" : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              {icon}
              <span>{label}</span>
              {section === "FAVORITES" && (
                <span className="library-count">{likedCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="queue-heading">
        <span>Queue</span>
        <button
          type="button"
          onClick={onToggleQueue}
          aria-label="Toggle queue"
          aria-pressed={showQueue}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
      <div className="sidebar-queue-list">
        {tracks.slice(0, 4).map((track) => (
          <button
            type="button"
            className={`sidebar-queue-track${track.id === currentTrack.id ? " is-current" : ""}`}
            key={track.id}
            onClick={() => onSelectTrack(track)}
          >
            <span className="sidebar-queue-dot" />
            <span className="sidebar-queue-copy">
              <strong>{track.title}</strong>
              <span>{track.artist}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="sidebar-footer">
        <div
          className={`sidebar-system-status${isOnline ? " is-online" : " is-offline"}`}
          role="status"
          aria-live="polite"
        >
          <ConnectionIcon aria-hidden="true" />
          <span>{isOnline ? "ONLINE" : "OFFLINE"}</span>
          <time>{time || "00:00"}</time>
        </div>
        <div className="sidebar-volume">
          <button
            type="button"
            onClick={() => onChangeVolume(volume === 0 ? 75 : 0)}
            aria-label={volume === 0 ? "Unmute" : "Mute"}
          >
            {volume === 0 ? <VolumeX /> : <Volume2 />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(event) => onChangeVolume(Number(event.target.value))}
            aria-label="Volume"
          />
        </div>
      </div>
    </aside>
  );
};