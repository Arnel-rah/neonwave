import React from "react";
import {
  Search,
  Home,
  LayoutGrid,
  ListMusic,
  Megaphone,
  Users,
  Clock,
  Download,
  Disc,
  User,
} from "lucide-react";
import { NavSection } from "../types/music";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onFocusSearch: () => void;
  userName?: string;
  userLocation?: string;
  avatarUrl?: string;
}

const MAIN_ITEMS: { id: NavSection; label: string; icon: React.ReactNode }[] = [
  { id: "HOME", label: "Home", icon: <Home className="w-4 h-4" /> },
  { id: "BROWSE", label: "Browse", icon: <LayoutGrid className="w-4 h-4" /> },
  { id: "PLAYLISTS", label: "Playlists", icon: <ListMusic className="w-4 h-4" /> },
  { id: "LIVE", label: "Live!", icon: <Megaphone className="w-4 h-4" /> },
  { id: "FRIENDS", label: "Friends", icon: <Users className="w-4 h-4" /> },
];

const LIBRARY_ITEMS: { id: NavSection; label: string; icon: React.ReactNode }[] = [
  { id: "RECENT", label: "Recent", icon: <Clock className="w-4 h-4" /> },
  { id: "SAVED", label: "Saved", icon: <Download className="w-4 h-4" /> },
  { id: "ALBUM", label: "Album", icon: <Disc className="w-4 h-4" /> },
  { id: "ARTISTS", label: "Artists", icon: <User className="w-4 h-4" /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onFocusSearch,
  userName = "Taz Noten",
  userLocation = "Toronto, ON",
  avatarUrl = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160&q=80",
}) => {
  return (
    <aside className="w-52 shrink-0 bg-transparent px-6 py-6 flex flex-col items-center gap-6 select-none">
      {/* Bouton loupe carré arrondi en haut à gauche */}
      <div className="w-full flex items-center justify-start">
        <button
          type="button"
          onClick={onFocusSearch}
          aria-label="Search music"
          className="w-8 h-8 rounded-lg bg-[#2a2a2a] hover:bg-[#333333] flex items-center justify-center text-neutral-200 transition-colors cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Profil utilisateur centré */}
      <div className="flex flex-col items-center text-center gap-2 pt-1">
        <img
          src={avatarUrl}
          alt={userName}
          className="w-16 h-16 rounded-full object-cover grayscale contrast-125"
        />
        <div>
          <p className="text-[13px] font-semibold text-neutral-100 leading-snug">
            {userName}
          </p>
          <p className="text-[10px] text-neutral-500 leading-tight mt-0.5">
            {userLocation}
          </p>
        </div>
      </div>

      {/* Navigation principale centrée */}
      <nav aria-label="Main navigation" className="w-full flex flex-col items-center space-y-2.5">
        {MAIN_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`w-32 flex items-center justify-center gap-3 text-[12.5px] transition-colors cursor-pointer ${
                isActive
                  ? "text-[#4ade80] font-medium"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <span className={isActive ? "text-[#4ade80]" : "text-neutral-500"}>
                {item.icon}
              </span>
              <span className="w-16 text-left">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* MY LIBRARY centré */}
      <div className="w-full flex flex-col items-center space-y-2.5 pt-2">
        <p className="text-[9.5px] font-semibold tracking-[0.14em] text-neutral-500 uppercase text-center">
          MY LIBRARY
        </p>
        <nav aria-label="Library navigation" className="w-full flex flex-col items-center space-y-2.5">
          {LIBRARY_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`w-32 flex items-center justify-center gap-3 text-[12.5px] transition-colors cursor-pointer ${
                  isActive
                    ? "text-[#4ade80] font-medium"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                <span className={isActive ? "text-[#4ade80]" : "text-neutral-500"}>
                  {item.icon}
                </span>
                <span className="w-16 text-left">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};