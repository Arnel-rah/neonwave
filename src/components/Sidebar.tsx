import type { FC } from "react";
import { AudioLines, LogIn, User } from "lucide-react";
import type { AuthStatus } from "../auth/AuthContext";
import type { User as AuthUser } from "../types/auth";
import type { NavSection } from "../types/music";
import { LIBRARY_ITEMS, MAIN_ITEMS } from "./navItems";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  user: AuthUser | null;
  authStatus: AuthStatus;
  onLogin: () => void;
}

interface ProfileBlockProps {
  user: AuthUser | null;
  authStatus: AuthStatus;
  onLogin: () => void;
}

const ProfileBlock: FC<ProfileBlockProps> = ({ user, authStatus, onLogin }) => {
  if (authStatus === "loading") {
    return <div aria-hidden="true" className="bg-subtle h-10 w-10 animate-pulse rounded-full" />;
  }

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onLogin}
          className="border-accent/35 bg-accent-soft/70 text-accent hover:border-accent hover:bg-accent-soft focus-visible:outline-accent inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-4 font-sans text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
          Sign in
        </button>
      </div>
    );
  }

  return (
    <a
      href={`/u/${user.username}`}
      title="View your public profile"
      className="group focus-visible:outline-accent flex min-w-0 items-center gap-2.5 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {user.avatar_url ? (
        <img
          src={user.avatar_url}
          alt={user.display_name ?? user.username}
          className="border-magenta h-10 w-10 rounded-full border object-cover"
        />
      ) : (
        <div className="bg-subtle text-magenta border-magenta flex h-10 w-10 items-center justify-center rounded-full border">
          <User className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <div className="hidden min-w-0 text-left sm:block">
        <p className="text-ink group-hover:text-accent truncate text-sm font-semibold transition-colors">
          {user.display_name ?? user.username}
        </p>
        <p className="text-muted truncate text-xs">@{user.username}</p>
      </div>
    </a>
  );
};

function BrandLink() {
  return (
    <a
      href="/"
      className="text-ink focus-visible:outline-accent font-display hover:text-accent inline-flex shrink-0 items-center gap-2 text-lg font-black tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <AudioLines className="text-magenta h-5 w-5 shrink-0" aria-hidden="true" />
      <span>Auralis</span>
    </a>
  );
}

export const Sidebar: FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  user,
  authStatus,
  onLogin,
}) => {
  const navItems = [...MAIN_ITEMS, ...LIBRARY_ITEMS];

  return (
    <header className="border-line-soft bg-page/95 relative z-40 flex min-h-16 shrink-0 items-center gap-4 border-b px-4 py-3 backdrop-blur-xl sm:px-6 lg:gap-8 lg:px-8">
      <BrandLink />
      <nav
        aria-label="Main navigation"
        className="flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`focus-visible:outline-accent flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3 font-sans text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isActive
                  ? "bg-magenta-soft text-magenta"
                  : "text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              <span className={isActive ? "text-magenta" : "text-faint"}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <ProfileBlock user={user} authStatus={authStatus} onLogin={onLogin} />
    </header>
  );
};
