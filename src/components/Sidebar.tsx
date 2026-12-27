import { useEffect, useRef, type FC, type ReactNode } from "react";
import {
  AudioLines,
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
    <div className={`flex w-full flex-col space-y-2 ${title ? "pt-1" : ""}`}>
      {title && (
        <p className="text-faint px-2 font-mono text-[9px] font-bold tracking-[0.26em] uppercase">
          // {title}
        </p>
      )}
      <nav aria-label={ariaLabel} className="flex w-full flex-col space-y-0.5">
        {items.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`group focus-visible:outline-accent flex h-10 w-full cursor-pointer items-center gap-3 border-l-2 px-3 font-mono text-xs tracking-[0.08em] uppercase transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isActive
                  ? "border-accent bg-subtle/80 text-accent font-bold shadow-[inset_8px_0_18px_-14px_rgba(0,240,255,0.8)]"
                  : "text-ink-2 hover:border-magenta/60 hover:bg-subtle/40 hover:text-ink border-transparent"
              }`}
            >
              <span
                className={
                  isActive ? "text-accent" : "text-muted group-hover:text-magenta transition-colors"
                }
              >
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
  <div className="border-magenta/60 bg-subtle text-magenta flex h-14 w-14 items-center justify-center border-2 shadow-[5px_5px_0_0_rgba(255,43,214,0.2)]">
    <User className="h-6 w-6" aria-hidden="true" />
  </div>
);

const ProfileBlock: FC<ProfileBlockProps> = ({ user, authStatus, onLogin }) => {
  if (authStatus === "loading") {
    return (
      <div
        aria-hidden="true"
        className="border-line bg-page/60 flex flex-col items-center gap-2 border p-3"
      >
        <div className="bg-subtle h-14 w-14 animate-pulse" />
        <div className="bg-subtle h-3.5 w-24 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="border-line bg-page/60 flex flex-col items-center gap-3 border p-3 text-center">
        <AvatarPlaceholder />
        <div>
          <p className="text-ink font-display text-xs font-bold tracking-[0.08em] uppercase">
            Guest
          </p>
          <p className="text-muted mt-1 font-mono text-[10px] leading-tight">
            Sign in to track your plays
          </p>
        </div>
        <button
          type="button"
          onClick={onLogin}
          className="cyber-cut bg-accent hover:bg-accent-hover focus-visible:outline-accent border-accent inline-flex w-full cursor-pointer items-center justify-center gap-2 border px-3 py-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#041116] uppercase shadow-[0_0_22px_rgba(0,240,255,0.35)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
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
      className="group border-line bg-page/60 focus-visible:outline-accent hover:border-magenta flex flex-col items-center gap-2 border p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {user.avatar_url ? (
        <img
          src={user.avatar_url}
          alt={user.display_name ?? user.username}
          className="border-magenta h-14 w-14 border-2 object-cover shadow-[5px_5px_0_0_rgba(255,43,214,0.2)]"
        />
      ) : (
        <AvatarPlaceholder />
      )}
      <div className="max-w-full">
        <p className="text-ink group-hover:text-accent font-display truncate text-xs font-bold tracking-[0.04em] uppercase transition-colors">
          {user.display_name ?? user.username}
        </p>
        <p className="text-muted mt-1 truncate font-mono text-[10px] leading-tight">
          @{user.username}
        </p>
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
    <aside className="cyber-panel border-line flex w-56 shrink-0 flex-col gap-5 overflow-y-auto border px-4 py-5 select-none">
      <div className="flex w-full items-start justify-between gap-2 px-1">
        <div>
          <a
            href="/"
            className="text-ink focus-visible:outline-accent font-display hover:text-accent inline-flex items-center gap-2 text-lg font-black tracking-[0.08em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <AudioLines className="neon-magenta h-5 w-5 shrink-0" aria-hidden="true" />
            Auralis
          </a>
          <p className="text-accent mt-1 font-mono text-[8px] tracking-[0.24em] uppercase">
            Retro cyber radio
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Search music"
            title="Search music"
            onClick={onFocusSearch}
            className="border-line bg-page/60 text-ink-2 hover:border-accent hover:text-accent focus-visible:outline-accent inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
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
            className="border-line bg-page/60 text-ink-2 hover:border-magenta hover:text-magenta focus-visible:outline-accent inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <FolderOpen className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ProfileBlock user={user} authStatus={authStatus} onLogin={onLogin} />

      <div className="via-accent/50 h-px w-full bg-linear-to-r from-transparent to-transparent" />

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

      <div className="border-line/70 text-faint mt-auto flex items-center justify-between border-t pt-3 font-mono text-[8px] tracking-[0.2em] uppercase">
        <span>SYS // 1984</span>
        <span className="text-accent flex items-center gap-1.5">
          <span className="bg-accent h-1.5 w-1.5 animate-pulse" />
          On Air
        </span>
      </div>
    </aside>
  );
};
