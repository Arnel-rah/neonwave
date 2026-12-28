import type { FC, ReactNode } from "react";
import {
  AudioLines,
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
        <p className="text-faint px-2 font-mono text-[13px] font-bold tracking-[0.26em] uppercase">
          {title}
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
                  ? "border-accent text-accent font-bold"
                  : "text-ink-2 hover:text-ink border-transparent"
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
  <div className="bg-subtle text-magenta border-magenta flex h-16 w-16 items-center justify-center rounded-full border">
    <User className="h-7 w-7" aria-hidden="true" />
  </div>
);

const ProfileBlock: FC<ProfileBlockProps> = ({ user, authStatus, onLogin }) => {
  if (authStatus === "loading") {
    return (
      <div aria-hidden="true" className="flex flex-col items-center gap-2">
        <div className="bg-subtle h-16 w-16 animate-pulse rounded-full" />
        <div className="bg-subtle h-3.5 w-24 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <AvatarPlaceholder />
        <div>
          <p className="text-ink font-display text-xs font-bold tracking-[0.08em] uppercase">
            Guest
          </p>
          <p className="text-muted mt-1 font-mono text-[13px] leading-tight">
            Sign in to track your plays
          </p>
        </div>
        <button
          type="button"
          onClick={onLogin}
          className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent inline-flex w-full cursor-pointer items-center justify-center gap-2 border px-3 py-2 font-mono text-[14px] font-bold tracking-[0.12em] uppercase transition-colors duration-150 hover:bg-[#0a3d50] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <LogIn className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">Sign in</span>
        </button>
      </div>
    );
  }

  return (
    <a
      href={`/u/${user.username}`}
      title="View your public profile"
      className="group focus-visible:outline-accent flex flex-col items-center gap-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {user.avatar_url ? (
        <img
          src={user.avatar_url}
          alt={user.display_name ?? user.username}
          className="border-magenta h-16 w-16 rounded-full border object-cover"
        />
      ) : (
        <AvatarPlaceholder />
      )}
      <div className="max-w-full">
        <p className="text-ink group-hover:text-accent font-display truncate text-xs font-bold tracking-[0.04em] uppercase transition-colors">
          {user.display_name ?? user.username}
        </p>
        <p className="text-muted mt-1 truncate font-mono text-[13px] leading-tight">
          @{user.username}
        </p>
      </div>
    </a>
  );
};

export const Sidebar: FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  user,
  authStatus,
  onLogin,
}) => {
  return (
    <aside className="flex w-56 shrink-0 flex-col gap-5 overflow-y-auto px-4 py-5 select-none">
      <div className="w-full px-1">
        <a
          href="/"
          className="text-ink focus-visible:outline-accent font-display hover:text-accent inline-flex items-center gap-2 text-lg font-black tracking-[0.08em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <AudioLines className="neon-magenta h-5 w-5 shrink-0" aria-hidden="true" />
          Auralis
        </a>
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
    </aside>
  );
};
