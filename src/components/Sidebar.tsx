import { useEffect, useRef, type FC, type ReactNode } from "react";
import {
  Search,
  FolderOpen,
  Home,
  LayoutGrid,
  ListMusic,
  Megaphone,
  Users,
  Clock,
  Download,
  Disc,
  LogIn,
  User,
} from "lucide-react";
import type { AuthStatus } from "../auth/AuthContext";
import type { User as AuthUser } from "../types/auth";
import type { NavSection } from "../types/music";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onFocusSearch: () => void;
  onImportFolder: (files: FileList) => void;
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
  { id: "BROWSE", label: "Discover", icon: <LayoutGrid className="h-4.5 w-4.5" /> },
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
    <div className={`flex w-full flex-col space-y-1.5 ${title ? "pt-2" : ""}`}>
      {title && (
        <p className="text-faint px-3 pb-1 text-[11px] font-semibold tracking-wide uppercase">
          {title}
        </p>
      )}
      <nav aria-label={ariaLabel} className="flex w-full flex-col space-y-1">
        {items.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`group focus-visible:outline-accent flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-[15px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isActive
                  ? "bg-subtle text-ink font-semibold"
                  : "text-ink-2 hover:bg-subtle hover:text-ink"
              }`}
            >
              <span className={isActive ? "text-ink" : "text-muted group-hover:text-ink"}>
                {item.icon}
              </span>
              <span className="text-left">{item.label}</span>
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
  <div className="border-line bg-subtle text-faint flex h-16 w-16 items-center justify-center rounded-full border">
    <User className="h-7 w-7" aria-hidden="true" />
  </div>
);

const ProfileBlock: FC<ProfileBlockProps> = ({ user, authStatus, onLogin }) => {
  if (authStatus === "loading") {
    return (
      <div aria-hidden="true" className="flex flex-col items-center gap-2 pt-1">
        <div className="bg-subtle h-16 w-16 animate-pulse rounded-full" />
        <div className="bg-subtle h-3.5 w-24 animate-pulse rounded" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center gap-3 pt-1 text-center">
        <AvatarPlaceholder />
        <div>
          <p className="text-ink text-sm leading-snug font-semibold">Guest</p>
          <p className="text-muted mt-0.5 text-xs leading-tight">Sign in to track your plays</p>
        </div>
        <button
          type="button"
          onClick={onLogin}
          className="bg-accent hover:bg-accent-hover focus-visible:outline-accent inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <LogIn className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Sign in</span>
        </button>
      </div>
    );
  }

  return (
    <a
      href={`/u/${user.username}`}
      title="View your public profile"
      className="group focus-visible:outline-accent flex flex-col items-center gap-2 pt-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {user.avatar_url ? (
        <img
          src={user.avatar_url}
          alt={user.display_name ?? user.username}
          className="border-line h-16 w-16 rounded-full border object-cover"
        />
      ) : (
        <AvatarPlaceholder />
      )}
      <div className="max-w-full">
        <p className="text-ink group-hover:text-accent truncate text-sm leading-snug font-semibold transition-colors">
          {user.display_name ?? user.username}
        </p>
        <p className="text-muted mt-0.5 truncate text-xs leading-tight">@{user.username}</p>
      </div>
    </a>
  );
};

export const Sidebar: FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onFocusSearch,
  onImportFolder,
  user,
  authStatus,
  onLogin,
}) => {
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    folderInputRef.current?.setAttribute("webkitdirectory", "");
  }, []);

  return (
    <aside className="border-line bg-surface flex w-56 shrink-0 flex-col gap-5 border-r px-4 py-5 select-none">
      <div className="flex w-full items-center justify-between gap-2 px-1">
        <a
          href="/"
          className="text-ink focus-visible:outline-accent text-xl font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Auralis
        </a>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Search music"
            title="Search music"
            onClick={onFocusSearch}
            className="text-ink-2 hover:bg-subtle hover:text-ink focus-visible:outline-accent inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Search className="h-4 w-4" />
          </button>

          <input
            ref={folderInputRef}
            type="file"
            multiple
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFolder(e.target.files);
              }
              e.target.value = "";
            }}
          />
          <button
            type="button"
            aria-label="Open local music folder"
            title="Open local music folder"
            onClick={() => folderInputRef.current?.click()}
            className="text-ink-2 hover:bg-subtle hover:text-ink focus-visible:outline-accent inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <FolderOpen className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ProfileBlock user={user} authStatus={authStatus} onLogin={onLogin} />

      <div className="bg-line-soft h-px w-full" />

      <NavGroup
        ariaLabel="Main navigation"
        items={MAIN_ITEMS}
        activeSection={activeSection}
        onSelectSection={onSelectSection}
      />

      <NavGroup
        ariaLabel="Library navigation"
        title="My library"
        items={LIBRARY_ITEMS}
        activeSection={activeSection}
        onSelectSection={onSelectSection}
      />
    </aside>
  );
};
