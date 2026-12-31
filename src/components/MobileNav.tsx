import { useEffect, type FC } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  ChevronRight,
  Compass,
  Home,
  ListMusic,
  LogIn,
  LogOut,
  MoreHorizontal,
  Play,
  User,
  Users,
  X,
} from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Cover } from "../profile/Cover";
import type { User as AuthUser } from "../types/auth";
import type { NavSection, Track } from "../types/music";
import { IconButton } from "./ui/IconButton";
import { LoadingSignal } from "./ui/LoadingSignal";
import { PlayingBars } from "./ui/PlayingBars";
import { LIBRARY_ITEMS, MAIN_ITEMS, type NavItemConfig } from "./navItems";

const PRIMARY_TABS: NavItemConfig[] = [
  { id: "HOME", label: "Home", icon: <Home className="h-5 w-5" /> },
  { id: "BROWSE", label: "Discover", icon: <Compass className="h-5 w-5" /> },
  { id: "PLAYLISTS", label: "Playlists", icon: <ListMusic className="h-5 w-5" /> },
  { id: "FRIENDS", label: "Friends", icon: <Users className="h-5 w-5" /> },
];

const PRIMARY_SECTION_IDS = new Set<NavSection>(PRIMARY_TABS.map((tab) => tab.id));
const LIVE_ITEMS = MAIN_ITEMS.filter((item) => item.id === "LIVE");

const TAB_BUTTON_CLASS =
  "focus-visible:outline-accent relative flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-none px-1 font-mono text-[10px] font-bold tracking-[0.1em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]";

interface BottomTabBarProps {
  activeSection: NavSection;
  moreOpen: boolean;
  onSelectSection: (section: NavSection) => void;
  onOpenMore: () => void;
}

const TabIndicator: FC = () => (
  <span
    aria-hidden="true"
    className="bg-accent absolute top-0 h-0.5 w-6 shadow-[0_0_8px_rgba(0,240,255,0.8)]"
  />
);

export const BottomTabBar: FC<BottomTabBarProps> = ({
  activeSection,
  moreOpen,
  onSelectSection,
  onOpenMore,
}) => {
  const isMoreActive = moreOpen || !PRIMARY_SECTION_IDS.has(activeSection);

  return (
    <nav
      aria-label="Primary navigation"
      className="border-line bg-page flex shrink-0 items-stretch border-t px-2 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {PRIMARY_TABS.map((tab) => {
        const isActive = !moreOpen && activeSection === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-label={tab.label}
            aria-current={isActive ? "page" : undefined}
            onClick={() => onSelectSection(tab.id)}
            className={`${TAB_BUTTON_CLASS} ${
              isActive ? "text-accent" : "text-muted hover:text-ink"
            }`}
          >
            {isActive && <TabIndicator />}
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        aria-label="More"
        aria-current={isMoreActive ? "page" : undefined}
        aria-expanded={moreOpen}
        onClick={onOpenMore}
        className={`${TAB_BUTTON_CLASS} ${
          isMoreActive ? "text-accent" : "text-muted hover:text-ink"
        }`}
      >
        {isMoreActive && <TabIndicator />}
        <MoreHorizontal className="h-5 w-5" />
        <span>More</span>
      </button>
    </nav>
  );
};

interface MobileMenuListProps {
  items: NavItemConfig[];
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
}

const MobileMenuList: FC<MobileMenuListProps> = ({ items, activeSection, onSelect }) => (
  <ul className="divide-line-soft divide-y">
    {items.map((item) => {
      const isActive = activeSection === item.id;
      return (
        <li key={item.id}>
          <button
            type="button"
            aria-current={isActive ? "page" : undefined}
            onClick={() => onSelect(item.id)}
            className={`focus-visible:outline-accent flex min-h-14 w-full cursor-pointer items-center gap-3 px-1 font-mono text-sm tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${
              isActive ? "text-accent font-bold" : "text-ink-2 hover:text-ink"
            }`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center border ${
                isActive ? "border-accent/60 text-accent" : "border-line text-muted"
              }`}
            >
              {item.icon}
            </span>
            <span className="flex-1 text-left">{item.label}</span>
            <ChevronRight
              aria-hidden="true"
              className={`h-4 w-4 shrink-0 ${isActive ? "text-accent" : "text-faint"}`}
            />
          </button>
        </li>
      );
    })}
  </ul>
);

const AvatarBadge: FC<{ user: AuthUser }> = ({ user }) => {
  if (user.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={user.display_name ?? user.username}
        className="border-magenta h-12 w-12 shrink-0 rounded-full border object-cover"
      />
    );
  }
  return (
    <div className="bg-subtle text-magenta border-magenta flex h-12 w-12 shrink-0 items-center justify-center rounded-full border">
      <User className="h-5 w-5" aria-hidden="true" />
    </div>
  );
};

interface MobileMoreSheetProps {
  onClose: () => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  currentTrack: Track;
  isPlaying: boolean;
  onOpenPlayer: () => void;
  user: AuthUser | null;
  authStatus: AuthStatus;
  onLogin: () => void;
  onLogout: () => void;
}

export const MobileMoreSheet: FC<MobileMoreSheetProps> = ({
  onClose,
  activeSection,
  onSelectSection,
  currentTrack,
  isPlaying,
  onOpenPlayer,
  user,
  authStatus,
  onLogin,
  onLogout,
}) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const selectSection = (section: NavSection) => {
    onSelectSection(section);
    onClose();
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-label="More menu"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 360, damping: 36 }}
        className="bg-page text-ink fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden font-sans lg:hidden"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <div>
            <p className="neon-magenta font-mono text-[11px] font-bold tracking-[0.24em] uppercase">
              Auralis
            </p>
            <h2 className="font-display text-2xl leading-none font-black tracking-[0.04em] uppercase">
              More
            </h2>
          </div>
          <IconButton
            aria-label="Close menu"
            className="text-ink hover:text-magenta h-11 w-11 p-0"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </IconButton>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onOpenPlayer}
            aria-label={`Open player: ${currentTrack.title}`}
            className="focus-visible:outline-accent border-line-soft hover:bg-subtle group flex w-full cursor-pointer items-center gap-3 border-b py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
          >
            <span className="border-line flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border">
              <Cover
                url={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="h-full w-full"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="neon-cyan block font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
                Now playing
              </span>
              <span className="text-ink font-display mt-0.5 block truncate text-[13px] leading-tight font-bold tracking-[0.02em] uppercase">
                {currentTrack.title}
              </span>
              <span className="text-muted mt-0.5 block truncate font-mono text-[13px] leading-tight">
                {currentTrack.artist}
              </span>
            </span>
            <span className="border-accent/50 bg-accent-soft text-accent flex h-9 w-9 shrink-0 items-center justify-center border">
              {isPlaying ? (
                <PlayingBars className="h-3.5" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
              )}
            </span>
          </button>

          <section aria-label="Account" className="border-line-soft border-t py-4">
            {authStatus === "loading" ? (
              <div className="flex min-h-14 items-center justify-center">
                <LoadingSignal label="Loading account" className="text-accent" />
              </div>
            ) : user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 px-1">
                  <AvatarBadge user={user} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-sm font-bold tracking-[0.04em] uppercase">
                      {user.display_name ?? user.username}
                    </p>
                    <p className="text-muted truncate font-mono text-[13px]">@{user.username}</p>
                  </div>
                  <a
                    href={`/u/${user.username}`}
                    className="border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent inline-flex min-h-10 items-center border px-3 font-mono text-[12px] font-bold tracking-[0.1em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    Profile
                  </a>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="focus-visible:outline-accent text-muted hover:text-danger flex min-h-11 w-full cursor-pointer items-center gap-3 px-1 font-mono text-[13px] font-bold tracking-[0.08em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="space-y-3 px-1">
                <div>
                  <p className="font-display text-sm font-bold tracking-[0.06em] uppercase">
                    Guest
                  </p>
                  <p className="text-muted mt-1 font-mono text-[13px] leading-snug">
                    Sign in to sync favorites, playlists and scrobbles.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onLogin}
                  className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 border px-3 font-mono text-[13px] font-bold tracking-[0.12em] uppercase transition-colors hover:bg-[#0a3d50] focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Sign in
                </button>
              </div>
            )}
          </section>

          <section aria-labelledby="mobile-more-library" className="pt-3">
            <h3
              id="mobile-more-library"
              className="text-faint px-1 pb-1 font-mono text-[12px] font-bold tracking-[0.24em] uppercase"
            >
              My library
            </h3>
            <MobileMenuList
              items={LIBRARY_ITEMS}
              activeSection={activeSection}
              onSelect={selectSection}
            />
          </section>

          <section aria-labelledby="mobile-more-explore" className="pt-6">
            <h3
              id="mobile-more-explore"
              className="text-faint px-1 pb-1 font-mono text-[12px] font-bold tracking-[0.24em] uppercase"
            >
              Explore
            </h3>
            <MobileMenuList
              items={LIVE_ITEMS}
              activeSection={activeSection}
              onSelect={selectSection}
            />
          </section>
        </div>
      </motion.section>
    </MotionConfig>
  );
};
