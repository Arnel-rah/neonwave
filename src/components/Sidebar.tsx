import React from "react";
import {
  Compass,
  Headphones,
  House,
  Clock3,
  Heart,
} from "lucide-react";
import { NavSection, Playlist } from "../types/music";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  playlists: Playlist[];
  likedCount: number;
}

const MENU_ITEMS: {
  label: string;
  section: NavSection;
  icon: React.ReactNode;
}[] = [
  { label: "Home", section: "HOME", icon: <House /> },
  { label: "Explore", section: "EXPLORE", icon: <Compass /> },
  { label: "Recent", section: "RECENT", icon: <Clock3 /> },
  { label: "Favorites", section: "FAVORITES", icon: <Heart /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  playlists,
  likedCount,
}) => {
  return (
    <aside className="library-sidebar">
      <div className="library-heading">
        <Headphones aria-hidden="true" />
        <span>Your library</span>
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

      <div className="playlist-heading">
        <span>Playlists</span>
        <button
          type="button"
          className="playlist-add"
          aria-label="Show playlists"
          onClick={() => onSelectSection("PLAYLISTS")}
        >
          +
        </button>
      </div>
      <div className="playlist-list">
        {playlists.map((playlist) => (
          <button
            type="button"
            className={`playlist-link${activeSection === "PLAYLISTS" ? " is-active" : ""}`}
            key={playlist.id}
            onClick={() => onSelectSection("PLAYLISTS")}
          >
            <img src={playlist.coverUrl} alt="" />
            <span>{playlist.name}</span>
          </button>
        ))}
      </div>
    </aside>
  );
};