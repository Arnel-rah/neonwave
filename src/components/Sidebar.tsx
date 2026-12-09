import type { FC, ReactNode } from "react";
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
import type { NavSection } from "../types/music";
import { Button } from "./ui/Button";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onFocusSearch: () => void;
  userName?: string;
  userLocation?: string;
  avatarUrl?: string;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: ReactNode;
}

const MAIN_ITEMS: NavItemConfig[] = [
  { id: "HOME", label: "Home", icon: <Home className="w-4.5 h-4.5" /> },
  { id: "BROWSE", label: "Browse", icon: <LayoutGrid className="w-4.5 h-4.5" /> },
  { id: "PLAYLISTS", label: "Playlists", icon: <ListMusic className="w-4.5 h-4.5" /> },
  { id: "LIVE", label: "Live!", icon: <Megaphone className="w-4.5 h-4.5" /> },
  { id: "FRIENDS", label: "Friends", icon: <Users className="w-4.5 h-4.5" /> },
];

const LIBRARY_ITEMS: NavItemConfig[] = [
  { id: "RECENT", label: "Recent", icon: <Clock className="w-4.5 h-4.5" /> },
  { id: "SAVED", label: "Saved", icon: <Download className="w-4.5 h-4.5" /> },
  { id: "ALBUM", label: "Album", icon: <Disc className="w-4.5 h-4.5" /> },
  { id: "ARTISTS", label: "Artists", icon: <User className="w-4.5 h-4.5" /> },
];

interface NavGroupProps {
  ariaLabel: string;
  title?: string;
  items: NavItemConfig[];
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
}

const NavGroup: FC<NavGroupProps> = ({
  ariaLabel,
  title,
  items,
  activeSection,
  onSelectSection,
}) => {
  return (
    <div className={`w-full flex flex-col items-center space-y-2.5 ${title ? "pt-2" : ""}`}>
      {title && (
        <p className="text-xs font-semibold tracking-[0.14em] text-neutral-500 uppercase text-center">
          {title}
        </p>
      )}
      <nav aria-label={ariaLabel} className="w-full flex flex-col items-center space-y-2.5">
        {items.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`w-36 flex items-center justify-center gap-3 text-[15px] transition-colors cursor-pointer ${
                isActive
                  ? "text-[#4ade80] font-medium"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <span className={isActive ? "text-[#4ade80]" : "text-neutral-500"}>
                {item.icon}
              </span>
              <span className="w-18 text-left">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export const Sidebar: FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onFocusSearch,
  userName = "Taz Noten",
  userLocation = "Toronto, ON",
  avatarUrl = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160&q=80",
}) => {
  return (
    <aside className="w-52 shrink-0 bg-transparent px-6 py-6 flex flex-col items-center gap-6 select-none">
      <div className="w-full flex items-center justify-start">
        <Button
          variant="surface"
          size="sm"
          aria-label="Search music"
          className="w-8 h-8 px-0! rounded-lg text-neutral-200"
          onClick={onFocusSearch}
        >
          <Search className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="flex flex-col items-center text-center gap-2 pt-1">
        <img
          src={avatarUrl}
          alt={userName}
          className="w-18 h-18 rounded-full object-cover grayscale contrast-125"
        />
        <div>
          <p className="text-base font-semibold text-neutral-100 leading-snug">
            {userName}
          </p>
          <p className="text-xs text-neutral-400 leading-tight mt-1">
            {userLocation}
          </p>
        </div>
      </div>

      <NavGroup
        ariaLabel="Main navigation"
        items={MAIN_ITEMS}
        activeSection={activeSection}
        onSelectSection={onSelectSection}
      />

      <NavGroup
        ariaLabel="Library navigation"
        title="MY LIBRARY"
        items={LIBRARY_ITEMS}
        activeSection={activeSection}
        onSelectSection={onSelectSection}
      />
    </aside>
  );
};