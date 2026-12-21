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

const GitHubIcon: FC<{ className?: string }> = ({ className = "h-3.5 w-3.5" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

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
              aria-current={isActive ? "page" : undefined}
              className={`group relative flex h-9 w-36 cursor-pointer items-center justify-center gap-3 px-3 text-base transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] ${
                isActive ? "font-medium text-[#38bdf8]" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]"
                />
              )}
              <span
                className={`transition-colors ${
                  isActive ? "text-[#38bdf8]" : "text-slate-500 group-hover:text-slate-300"
                }`}
              >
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

interface ProfileBlockProps {
  user: AuthUser | null;
  authStatus: AuthStatus;
  onLogin: () => void;
}

const AvatarPlaceholder: FC = () => (
  <div className="flex h-18 w-18 items-center justify-center rounded-full bg-[#1c192b] text-slate-500 shadow-[inset_0_1px_rgba(255,255,255,0.05)]">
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
        <button
          type="button"
          onClick={onLogin}
          className="group inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1c192b] px-3 py-2 text-xs font-medium text-slate-200 shadow-[inset_0_1px_rgba(255,255,255,0.06),0_6px_18px_rgba(7,6,14,0.45)] transition-all duration-150 hover:-translate-y-px hover:text-[#38bdf8] hover:shadow-[0_0_16px_rgba(56,189,248,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] active:translate-y-0"
        >
          <GitHubIcon className="h-3.5 w-3.5 shrink-0 text-[#e879f9] transition-colors group-hover:text-[#38bdf8]" />
          <span className="truncate">Sign in with GitHub</span>
        </button>
      </div>
    );
  }

  return (
    <a
      href={`/u/${user.username}`}
      target="_blank"
      rel="noopener noreferrer"
      title="View your public profile"
      className="group flex flex-col items-center gap-2 pt-1 text-center"
    >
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
        <p className="truncate text-base leading-snug font-semibold text-slate-100 transition-colors group-hover:text-[#38bdf8]">
          {user.display_name ?? user.username}
        </p>
        <p className="mt-1 truncate text-xs leading-tight text-slate-400">@{user.username}</p>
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
    <aside className="flex w-52 shrink-0 flex-col items-center gap-6 bg-transparent px-6 py-6 select-none">
      <div className="flex w-full items-center justify-start gap-2">
        <button
          type="button"
          aria-label="Search music"
          title="Search music"
          onClick={onFocusSearch}
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#1c192b] text-slate-200 transition-colors duration-150 hover:text-[#38bdf8] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#38bdf8]"
        >
          <Search className="h-3.5 w-3.5" />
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
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#1c192b] text-slate-200 transition-colors duration-150 hover:text-[#38bdf8] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#38bdf8]"
        >
          <FolderOpen className="h-3.5 w-3.5" />
        </button>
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
