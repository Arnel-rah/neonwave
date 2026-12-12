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
import type { AuthStatus } from "../auth/AuthContext";
import type { User as AuthUser } from "../types/auth";
import type { NavSection } from "../types/music";
import { Button } from "./ui/Button";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onFocusSearch: () => void;
  user: AuthUser | null;
  authStatus: AuthStatus;
  onLogin: () => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: ReactNode;
}

const MAIN_ITEMS: NavItemConfig[] = [
  { id: "HOME", label: "Home", icon: <Home className="h-4.5 w-4.5" /> },
  { id: "BROWSE", label: "Browse", icon: <LayoutGrid className="h-4.5 w-4.5" /> },
  { id: "PLAYLISTS", label: "Playlists", icon: <ListMusic className="h-4.5 w-4.5" /> },
  { id: "LIVE", label: "Live!", icon: <Megaphone className="h-4.5 w-4.5" /> },
  { id: "FRIENDS", label: "Friends", icon: <Users className="h-4.5 w-4.5" /> },
];

const LIBRARY_ITEMS: NavItemConfig[] = [
  { id: "RECENT", label: "Recent", icon: <Clock className="h-4.5 w-4.5" /> },
  { id: "SAVED", label: "Saved", icon: <Download className="h-4.5 w-4.5" /> },
  { id: "ALBUM", label: "Album", icon: <Disc className="h-4.5 w-4.5" /> },
  { id: "ARTISTS", label: "Artists", icon: <User className="h-4.5 w-4.5" /> },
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
    <div className={`flex w-full flex-col items-center space-y-2.5 ${title ? "pt-2" : ""}`}>
      {title && (
        <p className="text-center text-xs font-semibold tracking-[0.14em] text-slate-500 uppercase">
          {title}
        </p>
      )}
      <nav aria-label={ariaLabel} className="flex w-full flex-col items-center space-y-2.5">
        {items.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`flex w-36 cursor-pointer items-center justify-center gap-3 text-base transition-colors ${
                isActive ? "font-medium text-[#38bdf8]" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className={isActive ? "text-[#38bdf8]" : "text-slate-500"}>{item.icon}</span>
              <span className="w-18 text-left">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

interface ProfileBlockProps {
  user: AuthUser | null;
  authStatus: AuthStatus;
  onLogin: () => void;
}

const AvatarPlaceholder: FC = () => (
  <div className="flex h-18 w-18 items-center justify-center rounded-full bg-[#1c192b] text-slate-500">
    <User className="h-8 w-8" aria-hidden="true" />
  </div>
);

const ProfileBlock: FC<ProfileBlockProps> = ({ user, authStatus, onLogin }) => {
  if (authStatus === "loading") {
    return (
      <div aria-hidden="true" className="flex flex-col items-center gap-2 pt-1">
        <div className="h-18 w-18 animate-pulse rounded-full bg-[#1c192b]" />
        <div className="h-4 w-24 animate-pulse rounded bg-[#1c192b]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center gap-3 pt-1 text-center">
        <AvatarPlaceholder />
        <div>
          <p className="text-base leading-snug font-semibold text-slate-100">Guest</p>
          <p className="mt-1 text-xs leading-tight text-slate-400">Sign in to track your plays</p>
        </div>
        <Button variant="primary" size="sm" onClick={onLogin}>
          Sign in with GitHub
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 pt-1 text-center">
      {user.avatar_url ? (
        <img
          src={user.avatar_url}
          alt={user.display_name ?? user.username}
          className="h-18 w-18 rounded-full object-cover contrast-115 grayscale"
        />
      ) : (
        <AvatarPlaceholder />
      )}
      <div className="max-w-full">
        <p className="truncate text-base leading-snug font-semibold text-slate-100">
          {user.display_name ?? user.username}
        </p>
        <p className="mt-1 truncate text-xs leading-tight text-slate-400">@{user.username}</p>
      </div>
    </div>
  );
};

export const Sidebar: FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onFocusSearch,
  user,
  authStatus,
  onLogin,
}) => {
  return (
    <aside className="flex w-52 shrink-0 flex-col items-center gap-6 bg-transparent px-6 py-6 select-none">
      <div className="flex w-full items-center justify-start">
        <Button
          variant="surface"
          size="sm"
          aria-label="Search music"
          className="h-8 w-8 rounded-lg px-0! text-slate-200"
          onClick={onFocusSearch}
        >
          <Search className="h-3.5 w-3.5" />
        </Button>
      </div>

      <ProfileBlock user={user} authStatus={authStatus} onLogin={onLogin} />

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
