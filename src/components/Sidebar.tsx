import React from "react";
import {
  Folder,
  Play,
  Music,
  ListMusic,
  Clock,
  Heart,
} from "lucide-react";
import { LibraryTab } from "../types/music";

interface SidebarProps {
  activeTab: LibraryTab;
  onSelectTab: (tab: LibraryTab) => void;
}

const MENU_ITEMS: { label: LibraryTab; icon: React.ReactNode }[] = [
  { label: "NOW PLAYING", icon: <Play className="w-4 h-4 fill-current" /> },
  { label: "ALL TRACKS", icon: <Music className="w-4 h-4" /> },
  { label: "PLAYLISTS", icon: <ListMusic className="w-4 h-4" /> },
  { label: "RECENT", icon: <Clock className="w-4 h-4" /> },
  { label: "FAVORITES", icon: <Heart className="w-4 h-4 fill-current" /> },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  return (
    <aside className="h-full bg-[#09061a]/90 border-2 border-[#00f0ff] rounded-tl-2xl rounded-tr-2xl rounded-bl-md rounded-br-md shadow-[0_0_15px_rgba(0,240,255,0.18)] p-4 flex flex-col font-mono select-none">
      {/* Titre LIBRARY */}
      <div className="flex items-center gap-2.5 text-[#00f0ff] font-bold tracking-[0.2em] text-sm px-2 pb-4">
        <Folder className="w-4 h-4 fill-[#00f0ff]" />
        <span>LIBRARY</span>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-1.5">
        {MENU_ITEMS.map(({ label, icon }) => {
          const isActive = activeTab === label;
          return (
            <button
              key={label}
              onClick={() => onSelectTab(label)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-xs md:text-sm tracking-[0.15em] transition-all cursor-pointer ${
                isActive
                  ? "bg-[#00f0ff] text-[#070410] font-bold shadow-[0_0_12px_rgba(0,240,255,0.75)]"
                  : "text-cyan-100/80 hover:text-[#00f0ff] hover:bg-[#00f0ff]/10"
              }`}
            >
              <span className={isActive ? "text-[#070410]" : "text-[#00f0ff]"}>
                {icon}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
};